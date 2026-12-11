import { FileText } from 'lucide-react';
import { parrafosSolicitud, type Persona, type SolicitudCancelacion } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { HojaPapel } from '../ui/HojaPapel';

/** `persona` nula: suscripción `preparada`, todavía sin nombre ni correo para firmar. */
type Props = { solicitud: SolicitudCancelacion; persona: Persona | null };

/** La solicitud tal como sale en el correo: una plantilla con los datos de la captura. */
export function HojaSolicitud({ solicitud, persona }: Props) {
  return (
    <div className="grid gap-3">
      <HojaPapel className="border-t-4 border-primary">
        <p className="text-right">{fechaLarga(solicitud.fecha)}</p>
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
      <p className="flex items-start gap-2 rounded-md border border-line bg-surface-2 p-3 text-[15px]">
        <FileText aria-hidden className="mt-[3px] size-4 shrink-0 text-primary" />
        <span><b>Solicitud estándar</b> · datos iguales a tu captura · sin datos de pago</span>
      </p>
    </div>
  );
}
