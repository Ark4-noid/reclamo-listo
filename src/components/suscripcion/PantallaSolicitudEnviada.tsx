import Link from 'next/link';
import { ExternalLink, ReceiptText, Send } from 'lucide-react';
import { textoSolicitud } from '@/contracts';
import { BotonCopiar } from '../BotonCopiar';
import { Tarjeta } from '../ui/Tarjeta';
import { clasesBoton } from '../ui/clasesBoton';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { notaAvisoSinCancelar } from './textosSuscripcion';
import type { SuscripcionVista } from './vistaSuscripcion';

type Props = { suscripcion: SuscripcionVista };

/**
 * La solicitud salió. La cancelación la termina la persona en su cuenta, y la pantalla lo dice.
 * Escritorio: a la izquierda, ir a cancelar y dónde; a la derecha, el correo que salió y la solicitud.
 */
export function PantallaSolicitudEnviada({ suscripcion }: Props) {
  const { datos, canal, solicitud, decision, persona, aviso } = suscripcion;
  if (!datos || !canal || !solicitud || !persona) return null;
  const hayPagina = canal.tipo === 'pagina' && canal.urlCancelacion !== null;
  const sinCancelar = notaAvisoSinCancelar(aviso);

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <div className="grid gap-4">
        <div className="grid gap-2">
          <h1 className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-balance lg:text-[34px] lg:leading-[1.15]">
            Solicitud enviada. Falta cancelar en tu cuenta.
          </h1>
          {hayPagina && <p className="max-w-[60ch] text-lg text-muted">Nosotros no entramos a tu cuenta. Termina la cancelación aquí:</p>}
        </div>

        {hayPagina && canal.urlCancelacion && (
          <a href={canal.urlCancelacion} target="_blank" rel="noopener noreferrer" className={clasesBoton({ bloque: true, className: 'lg:w-auto lg:justify-self-start' })}>
            <ExternalLink aria-hidden /> Ir a cancelar
          </a>
        )}

        {sinCancelar && <p role="status" className="aviso-ambar">{sinCancelar}</p>}

        <DondeSeCancela canal={canal} servicio={datos.servicio} />

        <Link href="/" className="enlace justify-self-start gap-2">
          <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron igual? Haz un reclamo
        </Link>
      </div>

      <div className="grid gap-4 lg:sticky lg:top-6">
        <Tarjeta como="section" className="grid gap-1.5 text-[15px] break-words" aria-labelledby="titulo-correo">
          <h2 id="titulo-correo" className="mb-1 flex items-center gap-2 font-sans text-[13px] leading-tight font-bold tracking-[0.06em] text-muted uppercase">
            <Send aria-hidden className="size-4" /> El correo que enviamos
          </h2>
          {decision?.para && <p><b>Para:</b> {decision.para} <span className="text-muted">(buzón de prueba)</span></p>}
          <p><b>Asunto:</b> {decision?.asunto ?? solicitud.asunto}</p>
          {persona && <p><b>Te responden a:</b> {persona.correo}</p>}
        </Tarjeta>
        <HojaSolicitud solicitud={solicitud} persona={persona} />
        <BotonCopiar texto={textoSolicitud(solicitud)} etiqueta="Copiar" className={clasesBoton({ variante: 'secundario', bloque: true })} />
      </div>
    </div>
  );
}
