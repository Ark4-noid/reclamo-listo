import { parrafosSolicitud, type Persona, type SolicitudCancelacion } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { NotaAgente } from '../marca/NotaAgente';
import { HojaPapel } from '../ui/HojaPapel';

/** `persona` nula: suscripción `preparada`, todavía sin nombre ni correo para firmar. */
type Props = { solicitud: SolicitudCancelacion; persona: Persona | null };

/** La solicitud tal como sale en el correo: una plantilla con los datos de la captura, en la hoja de carta. */
export function HojaSolicitud({ solicitud, persona }: Props) {
  return (
    <div className="grid gap-3">
      <HojaPapel className="break-words">
        <p className="text-right font-sans text-[15px] text-muted">{fechaLarga(solicitud.fecha)}</p>
        <p className="mt-4 font-bold">{solicitud.destinatario}</p>
        <p className="mt-1"><span className="font-bold">Asunto:</span> {solicitud.asunto}</p>
        <div className="mt-5 grid gap-4">
          {parrafosSolicitud(solicitud).map((parrafo, i) => <p key={i} className="break-words">{parrafo}</p>)}
        </div>
        {persona ? (
          <>
            <p className="mt-8 font-bold">{persona.nombre}</p>
            <p className="break-all">{persona.correo}</p>
          </>
        ) : (
          <p className="mt-8 text-muted">Firma con tu nombre y tu correo.</p>
        )}
      </HojaPapel>
      <NotaAgente agente="revisor" tam={40} className="text-[15px]">
        <b>Solicitud estándar</b> · datos iguales a tu captura · sin datos de pago
      </NotaAgente>
    </div>
  );
}
