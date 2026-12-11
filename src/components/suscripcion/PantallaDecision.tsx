'use client';

import { Check, LoaderCircle, RotateCw, X } from 'lucide-react';
import type { Fecha, OpcionDecision, Suscripcion } from '@/contracts';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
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

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold leading-tight">{tituloDecision(datos, hoy)}</h1>
        <p className="text-lg text-tinta-suave">{bajadaDecision(datos, hoy)}</p>
      </div>

      <RotuloAdelanto aviso={aviso} />

      <div className="flex flex-col gap-3">
        {enviando === 'cancelar' && (
          <ol className="flex flex-col gap-2.5 rounded-2xl border border-borde bg-papel p-4" aria-live="polite">
            {['Enviando tu solicitud', 'Preparando los pasos'].map(texto => (
              <li key={texto} className="flex items-center gap-3 font-semibold">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fondo text-acento">
                  <LoaderCircle aria-hidden className="size-4 animate-spin" />
                </span>
                {texto}
              </li>
            ))}
          </ol>
        )}

        {enCurso && <p role="status" className="aviso-ambar">Estamos en eso.</p>}
        {comprobando && <p role="status" className="aviso-ambar">Ya hay una decisión registrada. La estamos comprobando.</p>}
        {fallo && <p role="alert" className={aMedias ? 'aviso-ambar' : 'aviso-rojo'}>{fallo.mensaje}</p>}
        {aMedias && !fallo && !apagados && <p role="status" className="aviso-ambar">Estamos terminando de enviar tu solicitud.</p>}

        {aMedias ? (
          <button type="button" className="boton" disabled={apagados} onClick={() => onDecidir('cancelar')}>
            <RotateCw aria-hidden className="size-5" /> Terminar envío
          </button>
        ) : fallo ? (
          <button type="button" className="boton" disabled={apagados} onClick={() => onDecidir(fallo.opcion)}>
            <RotateCw aria-hidden className="size-5" /> Intentar de nuevo
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="boton px-3" disabled={apagados} onClick={() => onDecidir('cancelar')}>
              <X aria-hidden className="size-5" strokeWidth={3} /> Cancelar
            </button>
            <button type="button" className="boton-secundario min-h-13 px-3 text-lg" disabled={apagados} onClick={() => onDecidir('mantener')}>
              <Check aria-hidden className="size-5" strokeWidth={3} /> Mantener
            </button>
          </div>
        )}

        <p className="text-tinta-suave">Si cancelas, enviamos tu solicitud y te mostramos dónde terminar la cancelación en tu cuenta.</p>
        <p className="rounded-xl bg-acento-suave p-3">
          <span aria-hidden>🧪 </span>
          <span className="font-semibold">Modo demostración:</span> la solicitud se envía a un buzón de prueba, no al servicio.
        </p>
      </div>

      <details className="rounded-2xl border border-borde bg-papel">
        <summary className="flex min-h-13 cursor-pointer items-center px-4 py-3 font-semibold text-acento-fuerte">Ver la solicitud</summary>
        <div className="px-3 pb-4"><HojaSolicitud solicitud={solicitud} persona={suscripcion.persona} /></div>
      </details>
      <details className="rounded-2xl border border-borde bg-papel">
        <summary className="flex min-h-13 cursor-pointer items-center px-4 py-3 font-semibold text-acento-fuerte">Dónde se cancela</summary>
        <div className="px-1 pb-1 [&>section]:border-0"><DondeSeCancela canal={canal} servicio={datos.servicio} /></div>
      </details>
    </div>
  );
}
