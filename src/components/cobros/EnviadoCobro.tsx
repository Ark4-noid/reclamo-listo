'use client';

import { Download, FlaskConical } from 'lucide-react';
import type { Caso } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { EnlaceCaso } from '@/components/caso/EnlaceCaso';
import { Kicker } from '@/components/caso/Kicker';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { urlPdf } from '@/components/clienteApi';
import { cuandoSeEnvio } from '@/components/cuandoSeEnvio';
import { LineaTiempo } from '@/components/LineaTiempo';
import { textoCopia, textoRecordatorio } from '@/components/promesaCorreo';
import { TextoEscalamiento } from '@/components/TextoEscalamiento';
import { TITULO_ENVIADO, TITULO_ENVIADO_DESTACADA } from '@/components/textos';
import { PasosBanco } from './PasosBanco';
import { nombreArchivoPdf } from '@/lib/nombrePdf';

type Props = { caso: Caso; onYaRespondieron: () => void };

/**
 * Enviado del cobro (revisión #80, hallazgo 5). Dice la verdad de cada vía: al comercio le enviamos la carta;
 * la solicitud al banco la presentas tú. Solo se adjunta reclamo.pdf: la captura no viaja.
 */
export function EnviadoCobro({ caso, onYaRespondieron }: Props) {
  const { envio, seguimiento, escalamiento, cobro, carta, hechos } = caso;
  if (!envio || !seguimiento || !escalamiento || !cobro || !carta || !hechos || !caso.persona || !caso.pais) return null;
  const banco = cobro.via === 'banco';
  const recordatorio = fechaSinAnio(hoyEn(caso.pais, new Date(seguimiento.programadoPara)));
  const cuando = cuandoSeEnvio(envio.enviadoEn ?? caso.actualizadoEn, caso.pais, new Date());
  const organismo = banco ? 'la Condusef' : 'Profeco';

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-5 lg:gap-7">
        <TituloPantalla destacada={banco ? 'guardada' : TITULO_ENVIADO_DESTACADA} bajada={banco ? 'Ahora preséntala tú en tu banco. Nosotros no la presentamos.' : undefined}>
          {/* Al comercio sale una carta: el mismo título que ticket y vuelo. Al banco no sale nada: la presenta la persona. */}
          {banco ? 'Listo. Tu solicitud de aclaración está guardada.' : TITULO_ENVIADO}
        </TituloPantalla>
        <LineaTiempo
          hitos={[
            banco
              ? { estado: 'hecho', cuando, texto: envio.copiaALaPersona ? `Guardamos tu solicitud y te mandamos una copia a ${caso.persona.correo}` : 'Guardamos tu solicitud. Descárgala en PDF para presentarla.' }
              : { estado: 'hecho', cuando, texto: `Carta enviada a ${envio.para}` },
            banco
              ? { estado: 'pendiente', cuando: 'Ahora', texto: 'Preséntala en el canal de aclaraciones de tu banco: su aplicación, su sitio o una sucursal.' }
              : { estado: 'pendiente', cuando: recordatorio, texto: textoRecordatorio(seguimiento) },
            { estado: 'eventual', cuando: banco ? 'Si tu banco no responde' : 'Si no responden', texto: `Tienes el texto listo para tu queja ante ${organismo}; la presentas tú.` },
          ]}
        />
        {banco && <PasosBanco carta={carta} pasos={escalamiento.pasos.slice(0, 1).concat('Guarda el folio que te dé tu banco y la fecha en que la presentaste.')} />}
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        <section aria-labelledby="titulo-correo-cobro" className="rl-card flex flex-col gap-1.5 p-4 text-[15px] break-words lg:p-5">
          <Kicker id="titulo-correo-cobro" className="mb-1">El correo que salió</Kicker>
          <p><b>Para:</b> {envio.para} (buzón de prueba)</p>
          <p><b>Asunto:</b> {envio.asunto}</p>
          <p><b>Adjuntos:</b> reclamo.pdf (sin tu captura)</p>
          {/* B2: solo se dice que hubo copia si de verdad salió hacia la persona. */}
          <p className="text-muted">{textoCopia(envio, caso.persona.correo)}</p>
          <p className="mt-2 flex items-start gap-2 rounded-md bg-primary-soft p-3">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span><b>Modo demostración:</b> el correo se envía a un buzón de prueba, no {banco ? 'a tu banco' : 'al comercio'}.</span>
          </p>
        </section>
        <a href={urlPdf(caso.id)} download={nombreArchivoPdf(caso.hechos?.tienda)} className={clasesBoton({ variante: 'secundario', bloque: true })}>
          <Download aria-hidden />
          Descargar PDF
        </a>
        <p className="text-[15px] text-muted">
          {banco
            ? 'Tu banco te responde a ti cuando presentes la solicitud. Te recordaremos revisar si contestó.'
            : `${hechos.tienda} te responderá a tu correo. Nosotros no vemos tu buzón: por eso te recordamos revisarlo.`}
        </p>
        <details className="group rl-card shadow-none">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-lg px-3.5 py-3 font-bold [&::-webkit-details-marker]:hidden">
            Si no te responden: tu queja ante {organismo}
          </summary>
          <div className="px-3.5 pb-3.5">
            <TextoEscalamiento casoId={caso.id} escalamiento={escalamiento} tienda={hechos.tienda} />
          </div>
        </details>
        <button type="button" className="rl-enlace self-start text-left" onClick={onYaRespondieron}>¿Ya te respondieron?</button>
        <EnlaceCaso />
      </div>
    </div>
  );
}
