import type { Caso } from '@/contracts';
import { urlPdf } from './clienteApi';

type Props = { caso: Caso };

// Versión mínima: la confirmación completa, el seguimiento, el escalado y el cierre
// (docs/spec/05-ui.md, secciones 3.3 a 3.6) llegan con el paso 4 del paquete.
export function PantallaEnviado({ caso }: Props) {
  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">Listo. Tu reclamo fue enviado.</h1>
      {caso.envio && (
        <div className="bloque flex flex-col gap-1 break-words">
          <p><span className="font-semibold">Para:</span> {caso.envio.para}</p>
          <p><span className="font-semibold">Asunto:</span> {caso.envio.asunto}</p>
          <p><span className="font-semibold">Te responden a:</span> {caso.persona.correo}</p>
        </div>
      )}
      <p>La tienda te responderá a tu correo. Nosotros no vemos tu buzón: por eso te recordamos revisarlo.</p>
      <a href={urlPdf(caso.id)} target="_blank" rel="noopener noreferrer" className="boton">Descargar PDF</a>
    </div>
  );
}
