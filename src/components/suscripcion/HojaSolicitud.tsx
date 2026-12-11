import { parrafosSolicitud, type Persona, type SolicitudCancelacion } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';

type Props = { solicitud: SolicitudCancelacion; persona: Persona };

/** La solicitud tal como sale en el correo: una plantilla con los datos de la captura. */
export function HojaSolicitud({ solicitud, persona }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <article data-theme="light" className="rounded-sm border-t-4 border-acento bg-paper px-5 py-6 font-carta text-lg leading-relaxed shadow-[0_1px_2px_rgb(20_33_31/0.08),0_8px_24px_rgb(20_33_31/0.10)]">
        <p className="text-right">{fechaLarga(solicitud.fecha)}</p>
        <p className="mt-4 font-bold">{solicitud.destinatario}</p>
        <p className="mt-1"><span className="font-bold">Asunto:</span> {solicitud.asunto}</p>
        <div className="mt-5 flex flex-col gap-4">
          {parrafosSolicitud(solicitud).map((parrafo, i) => <p key={i} className="break-words">{parrafo}</p>)}
        </div>
        <p className="mt-8 font-bold">{persona.nombre}</p>
        <p className="break-all">{persona.correo}</p>
      </article>
      <p className="rounded-xl border border-acento bg-acento-suave p-3">
        <span aria-hidden>📄 </span>
        <span className="font-semibold text-acento-fuerte">Solicitud estándar</span> · datos iguales a tu captura · sin datos de pago
      </p>
    </div>
  );
}
