import Link from 'next/link';
import { ExternalLink, ReceiptText } from 'lucide-react';
import { textoSolicitud, type Suscripcion } from '@/contracts';
import { BotonCopiar } from '../BotonCopiar';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { notaAvisoSinCancelar } from './textosSuscripcion';

type Props = { suscripcion: Suscripcion };

/** La solicitud salió. La cancelación la termina la persona en su cuenta, y la pantalla lo dice. */
export function PantallaSolicitudEnviada({ suscripcion }: Props) {
  const { datos, canal, solicitud, decision, persona, aviso } = suscripcion;
  if (!datos || !canal || !solicitud || !persona) return null;
  const hayPagina = canal.tipo === 'pagina' && canal.urlCancelacion !== null;
  const sinCancelar = notaAvisoSinCancelar(aviso);

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold leading-tight">Solicitud enviada. Falta cancelar en tu cuenta.</h1>
        {hayPagina && <p className="text-lg text-tinta-suave">Nosotros no entramos a tu cuenta. Termina la cancelación aquí:</p>}
      </div>

      {hayPagina && canal.urlCancelacion && (
        <a href={canal.urlCancelacion} target="_blank" rel="noopener noreferrer" className="boton">
          <ExternalLink aria-hidden className="size-5" /> Ir a cancelar
        </a>
      )}

      <DondeSeCancela canal={canal} servicio={datos.servicio} />

      <section className="bloque flex flex-col gap-1.5 break-words" aria-label="El correo que enviamos">
        {decision?.para && <p><span className="font-semibold">Para:</span> {decision.para}</p>}
        <p><span className="font-semibold">Asunto:</span> {decision?.asunto ?? solicitud.asunto}</p>
        <p><span className="font-semibold">Te responden a:</span> {persona.correo}</p>
      </section>

      {sinCancelar && <p role="status" className="aviso-ambar">{sinCancelar}</p>}

      <HojaSolicitud solicitud={solicitud} persona={persona} />
      <BotonCopiar texto={textoSolicitud(solicitud)} etiqueta="Copiar" />

      <Link href="/" className="enlace self-start gap-2">
        <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron igual? Haz un reclamo
      </Link>
    </div>
  );
}
