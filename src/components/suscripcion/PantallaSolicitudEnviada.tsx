import Link from 'next/link';
import { ExternalLink, ReceiptText } from 'lucide-react';
import { textoSolicitud, type Suscripcion } from '@/contracts';
import { BotonCopiar } from '../BotonCopiar';
import { Kicker } from '../caso/Kicker';
import { TituloPantalla } from '../caso/TituloPantalla';
import { Tarjeta } from '../ui/Tarjeta';
import { clasesBoton } from '../ui/clasesBoton';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { notaAvisoSinCancelar } from './textosSuscripcion';

type Props = { suscripcion: Suscripcion };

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
        <TituloPantalla
          destacada="enviada"
          bajada={hayPagina ? 'Nosotros no entramos a tu cuenta. Termina la cancelación aquí:' : undefined}
        >
          Solicitud enviada. Falta cancelar en tu cuenta.
        </TituloPantalla>

        {hayPagina && canal.urlCancelacion && (
          <a href={canal.urlCancelacion} target="_blank" rel="noopener noreferrer" className={clasesBoton({ bloque: true, className: 'lg:w-auto lg:justify-self-start' })}>
            <ExternalLink aria-hidden /> Ir a cancelar
          </a>
        )}

        {sinCancelar && <p role="status" className="rl-aviso rl-aviso--turn">{sinCancelar}</p>}

        <DondeSeCancela canal={canal} servicio={datos.servicio} />

        <Link href="/" className="rl-enlace justify-self-start gap-2">
          <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron igual? Haz un reclamo
        </Link>
      </div>

      <div className="grid gap-4 lg:sticky lg:top-6">
        <Tarjeta como="section" className="grid gap-1.5 text-[15px] break-words" aria-labelledby="titulo-correo">
          <Kicker id="titulo-correo" className="mb-1">El correo que enviamos</Kicker>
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
