'use client';

import { Check, Hand, LoaderCircle, RotateCw, X } from 'lucide-react';
import type { Fecha, OpcionDecision, Suscripcion } from '@/contracts';
import { Kicker } from '../caso/Kicker';
import { TituloPantalla } from '../caso/TituloPantalla';
import { dominioDe } from '../textos';
import { fechaLarga, monto, montoConMoneda } from '@/lib/fechas';
import { Boton } from '../ui/Boton';
import { ChipEstado } from '../ui/ChipEstado';
import { Tarjeta } from '../ui/Tarjeta';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { NotaDemo } from './NotaDemo';
import { Plegable } from './Plegable';
import { RotuloAdelanto } from './RotuloAdelanto';
import { bajadaDecision, tituloDecision } from './textosSuscripcion';
import type { EstadoDecision } from './useSuscripcion';

type Props = {
  suscripcion: Suscripcion;
  /** Hoy en México, según la hora del servidor. */
  hoy: Fecha;
  decision: EstadoDecision;
  onDecidir: (opcion: OpcionDecision) => void;
};

/**
 * «Tú decides». Los dos botones tienen el mismo peso visual (misma variante, alto y ancho):
 * cancelar no se esconde ni se empuja. Escritorio: decisión a la izquierda, la suscripción a la derecha.
 */
export function PantallaDecision({ suscripcion, hoy, decision, onDecidir }: Props) {
  const { datos, canal, solicitud, aviso } = suscripcion;
  if (!datos || !canal || !solicitud || !suscripcion.persona) return null;

  const enviando = decision.fase === 'enviando' ? decision.opcion : null;
  const enCurso = decision.fase === 'fallo' && decision.codigo === 'ENVIO_EN_CURSO';
  // Un «Cancelar» que quedó a medias (en esta pestaña o en otra): solo se puede terminar.
  const aMedias = suscripcion.decision?.opcion === 'cancelar'
    || (decision.fase === 'fallo' && decision.codigo === 'DECISION_YA_TOMADA');
  const fallo = decision.fase === 'fallo' && !enCurso ? decision : null;
  const comprobando = decision.fase === 'comprobando';
  const apagados = enviando !== null || enCurso || comprobando;
  const pagina = canal.tipo === 'pagina' && canal.urlCancelacion ? canal.urlCancelacion : null;

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <Tarjeta como="section" turno className="grid gap-4" aria-labelledby="titulo-decision">
        <ChipEstado estado="te-toca" icono={Hand} className="justify-self-start" />
        <div className="flex flex-col gap-2.5">
          {/* La cifra del cobro es la respuesta del título: va en cursiva. */}
          <div id="titulo-decision">
            <TituloPantalla destacada={datos.monto !== null ? monto(datos.monto, 'MXN') : 'te cobra'}>{tituloDecision(datos, hoy)}</TituloPantalla>
          </div>
          <p className="max-w-[60ch] text-lg text-pretty text-muted">{bajadaDecision(datos, hoy)}</p>
        </div>

        <RotuloAdelanto aviso={aviso} />

        {enviando === 'cancelar' && (
          <ol className="grid gap-2.5 rounded-md bg-surface-2 p-4" aria-live="polite">
            {['Enviando tu solicitud', 'Preparando los pasos'].map(texto => (
              <li key={texto} className="flex items-center gap-3 font-bold">
                <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
                {texto}
              </li>
            ))}
          </ol>
        )}

        {enCurso && <p role="status" className="rl-aviso rl-aviso--turn">Estamos en eso.</p>}
        {comprobando && <p role="status" className="rl-aviso rl-aviso--turn">Ya hay una decisión registrada. La estamos comprobando.</p>}
        {fallo && <p role="alert" className={aMedias ? 'rl-aviso rl-aviso--turn' : 'rl-aviso rl-aviso--error'}>{fallo.mensaje}</p>}
        {aMedias && !fallo && !apagados && <p role="status" className="rl-aviso rl-aviso--turn">Estamos terminando de enviar tu solicitud.</p>}

        {aMedias ? (
          <Boton bloque disabled={apagados} onClick={() => onDecidir('cancelar')}>
            <RotateCw aria-hidden /> Terminar envío
          </Boton>
        ) : fallo ? (
          <Boton bloque disabled={apagados} onClick={() => onDecidir(fallo.opcion)}>
            <RotateCw aria-hidden /> Intentar de nuevo
          </Boton>
        ) : (
          <div className="grid grid-cols-2 gap-2.5" data-botones="decision">
            <Boton variante="secundario" className="px-3" disabled={apagados} onClick={() => onDecidir('cancelar')}>
              <X aria-hidden strokeWidth={2.5} /> Cancelar
            </Boton>
            <Boton variante="secundario" className="px-3" disabled={apagados} onClick={() => onDecidir('mantener')}>
              <Check aria-hidden strokeWidth={2.5} /> Mantener
            </Boton>
          </div>
        )}

        <p className="text-[15px] text-muted">
          Si cancelas, enviamos tu solicitud y te mostramos dónde terminar la cancelación en tu cuenta. Nosotros no entramos a tu cuenta.
        </p>
      </Tarjeta>

      <div className="grid gap-4 lg:sticky lg:top-6">
        <Tarjeta como="section" className="grid gap-1.5 text-[15px]" aria-labelledby="titulo-tu-suscripcion">
          <Kicker id="titulo-tu-suscripcion" className="mb-1">Tu suscripción</Kicker>
          {(datos.plan || datos.monto !== null) && (
            <p>
              <b>Plan:</b> {[datos.plan, datos.monto !== null ? montoConMoneda(datos.monto, 'MXN') : null].filter(Boolean).join(' · ')}
            </p>
          )}
          <p><b>Cobro:</b> {fechaLarga(datos.fechaCobro)}</p>
          {pagina && <p className="break-words"><b>Dónde se cancela:</b> {dominioDe(pagina)}</p>}
        </Tarjeta>
        <Plegable titulo="Ver la solicitud">
          <HojaSolicitud solicitud={solicitud} persona={suscripcion.persona} />
        </Plegable>
        <Plegable titulo="Dónde se cancela">
          <DondeSeCancela canal={canal} servicio={datos.servicio} sinMarco sinTitulo />
        </Plegable>
        <NotaDemo>
          <b className="text-text">Modo demostración:</b> la solicitud se envía a un buzón de prueba, no al servicio.
        </NotaDemo>
      </div>
    </div>
  );
}
