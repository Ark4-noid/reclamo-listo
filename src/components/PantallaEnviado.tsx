'use client';

import { useEffect, useState } from 'react';
import type { Caso } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { BotonCopiar } from './BotonCopiar';
import { LineaTiempo } from './LineaTiempo';
import { TextoEscalamiento } from './TextoEscalamiento';
import { urlPdf } from './clienteApi';
import { ORGANISMO } from './textos';

type Props = {
  caso: Caso;
  /** Lleva a la pregunta de seguimiento sin esperar la fecha. */
  onYaRespondieron: () => void;
};

/** «Hoy, 15:02», o la fecha si el envío fue otro día. */
function cuandoSeEnvio(iso: string, caso: Caso): string {
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const esHoy = fecha.toDateString() === new Date().toDateString();
  return esHoy ? `Hoy, ${hora}` : `${fechaSinAnio(hoyEn(caso.pais, fecha))}, ${hora}`;
}

export function PantallaEnviado({ caso, onYaRespondieron }: Props) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.href), []);

  const { envio, seguimiento, escalamiento, hechos } = caso;
  if (!envio || !seguimiento || !escalamiento || !hechos) return null;

  const organismo = ORGANISMO[escalamiento.organismo];
  const fechaRecordatorio = fechaSinAnio(hoyEn(caso.pais, new Date(seguimiento.programadoPara)));

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">Listo. Tu reclamo fue enviado.</h1>

      <LineaTiempo
        hitos={[
          { estado: 'hecho', cuando: cuandoSeEnvio(envio.enviadoEn ?? caso.actualizadoEn, caso), texto: `Carta enviada a ${envio.para}` },
          { estado: 'pendiente', cuando: fechaRecordatorio, texto: 'Te recordamos revisar si te respondieron' },
          { estado: 'eventual', cuando: 'Si no responden', texto: `Reclamo ${organismo.ante}, ya preparado` },
        ]}
      />

      <section className="bloque flex flex-col gap-1.5 break-words" aria-label="El correo que enviamos">
        <p><span className="font-semibold">Para:</span> {envio.para}</p>
        <p><span className="font-semibold">Asunto:</span> {envio.asunto}</p>
        <p><span className="font-semibold">Adjuntos:</span> reclamo.pdf, ticket.jpg</p>
        <p><span className="font-semibold">Te responden a:</span> {caso.persona.correo}</p>
        <p className="mt-1.5 rounded-xl bg-acento-suave p-3">
          <span aria-hidden>🧪 </span>
          <span className="font-semibold">Modo demostración:</span> el correo se envía a un buzón de prueba, no a la tienda.
        </p>
      </section>

      <p>La tienda te responderá a tu correo. Nosotros no vemos tu buzón: por eso te recordamos revisarlo.</p>

      <a href={urlPdf(caso.id)} target="_blank" rel="noopener noreferrer" className="boton">Descargar PDF</a>

      <details className="rounded-2xl border border-borde bg-papel">
        <summary className="flex min-h-13 cursor-pointer items-center px-4 py-3 font-semibold text-acento-fuerte">
          Si no te responden: tu reclamo {organismo.ante}, ya escrito
        </summary>
        <div className="px-4 pb-4">
          <TextoEscalamiento casoId={caso.id} escalamiento={escalamiento} tienda={hechos.tienda} />
        </div>
      </details>

      <button type="button" className="enlace self-start text-left" onClick={onYaRespondieron}>¿Ya te respondieron?</button>

      <footer className="flex flex-col gap-2 border-t border-borde pt-4">
        <p className="text-tinta-suave">
          Guarda este enlace para volver a tu reclamo:
          <span className="block break-all">{url}</span>
        </p>
        <BotonCopiar texto={url} etiqueta="Copiar enlace" />
      </footer>
    </div>
  );
}
