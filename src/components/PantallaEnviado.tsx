'use client';

import { ChevronDown, Download, FlaskConical } from 'lucide-react';
import { conMayuscula, destinatarioDe, nombreFotoDe, type Caso } from '@/contracts';
import { fechaSinAnio, hoyEn, monto } from '@/lib/fechas';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { EnlaceCaso } from './caso/EnlaceCaso';
import { Kicker } from './caso/Kicker';
import { TituloPantalla } from './caso/TituloPantalla';
import { TusPlazos } from './caso/TusPlazos';
import { plazosVisibles } from './caso/plazosVisibles';
import { LineaTiempo } from './LineaTiempo';
import { TextoEscalamiento } from './TextoEscalamiento';
import { TRAMITE } from './escalamiento/tramite';
import { urlPdf } from './clienteApi';
import { cuandoSeEnvio } from './cuandoSeEnvio';

type Props = {
  caso: Caso;
  /** Lleva a la pregunta de seguimiento sin esperar la fecha. */
  onYaRespondieron: () => void;
};

/**
 * Enviado (boceto, pantalla 6). Escritorio: dos columnas 7/5; a la izquierda el título, la línea de tiempo y
 * «Tus plazos»; a la derecha, fija, el correo que salió, el PDF, el trámite ante la autoridad y el enlace del caso.
 * Celular: lo mismo en una columna, en ese orden.
 */
export function PantallaEnviado({ caso, onYaRespondieron }: Props) {
  const { envio, seguimiento, escalamiento, hechos } = caso;
  if (!envio || !seguimiento || !escalamiento || !hechos || !caso.persona || !caso.pais) return null;

  const tramite = TRAMITE[escalamiento.organismo];
  const fechaRecordatorio = fechaSinAnio(hoyEn(caso.pais, new Date(seguimiento.programadoPara)));
  const plazos = plazosVisibles(caso);
  // Lo que está en juego (dirección v2 §4.7): el precio del producto en los reclamos por producto. Nunca «recuperado».
  const enJuego = (caso.tipo === 'defecto' || caso.tipo === 'retracto') && hechos.precio !== null ? hechos.precio : null;

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-5 lg:gap-7">
        <TituloPantalla>Listo. Tu reclamo fue enviado.</TituloPantalla>
        {enJuego !== null && (
          <section aria-labelledby="titulo-en-juego" className="flex flex-col gap-1.5">
            <h2 id="titulo-en-juego" className="font-sans text-[15px] font-bold tracking-normal text-muted">En juego con {hechos.tienda}</h2>
            <p className="font-display text-[2.75rem] leading-none font-extrabold tracking-display tabular-nums lg:text-6xl">
              {monto(enJuego, hechos.moneda)} <span className="font-sans text-lg font-bold tracking-normal text-muted">{hechos.moneda}</span>
            </p>
            {hechos.producto && <p className="text-[15px] text-muted">Lo que pagaste por {hechos.producto}.</p>}
          </section>
        )}
        <LineaTiempo
          hitos={[
            { estado: 'hecho', cuando: cuandoSeEnvio(envio.enviadoEn ?? caso.actualizadoEn, caso.pais, new Date()), texto: `Carta enviada a ${envio.para}` },
            { estado: 'pendiente', cuando: fechaRecordatorio, texto: 'Te recordamos revisar si te respondieron. Respondes desde el correo.' },
            { estado: 'eventual', cuando: 'Si no responden', texto: tramite.yaEscrito },
          ]}
        />
        <TusPlazos plazos={plazos} normas={caso.normas} />
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        <section aria-labelledby="titulo-correo" className="rl-card flex flex-col gap-1.5 p-4 text-[15px] break-words lg:p-5">
          <Kicker id="titulo-correo" className="mb-1">El correo que salió</Kicker>
          <p><b>Para:</b> {envio.para} (buzón de prueba)</p>
          <p><b>Asunto:</b> {envio.asunto}</p>
          <p><b>Adjuntos:</b> reclamo.pdf, {nombreFotoDe(caso.tipo)}.jpg</p>
          <p><b>Te responden a:</b> {caso.persona.correo}</p>
          <p className="mt-2 flex items-start gap-2 rounded-sm bg-primary-soft p-3">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span><b>Modo demostración:</b> el correo se envía a un buzón de prueba, no a {destinatarioDe(caso.tipo)}.</span>
          </p>
        </section>

        <a href={urlPdf(caso.id)} download="reclamo.pdf" className={clasesBoton({ variante: 'secundario', bloque: true })}>
          <Download aria-hidden />
          Descargar PDF
        </a>
        <p className="text-[15px] text-muted">{conMayuscula(destinatarioDe(caso.tipo))} te responderá a tu correo. Nosotros no vemos tu buzón: por eso te recordamos revisarlo.</p>

        <details className="group rl-card shadow-none">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-lg px-3.5 py-3 font-bold [&::-webkit-details-marker]:hidden">
            Si no te responden: {tramite.tuTramite}
            <ChevronDown aria-hidden className="ml-auto size-[18px] shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-3.5 pb-3.5">
            <TextoEscalamiento casoId={caso.id} escalamiento={escalamiento} tienda={hechos.tienda} />
          </div>
        </details>

        <button type="button" className="enlace self-start text-left" onClick={onYaRespondieron}>¿Ya te respondieron?</button>

        <EnlaceCaso />
      </div>
    </div>
  );
}
