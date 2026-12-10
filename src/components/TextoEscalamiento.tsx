import type { Escalamiento } from '@/contracts';
import { BotonCopiar } from './BotonCopiar';
import { urlPdf } from './clienteApi';

type Props = {
  casoId: string;
  escalamiento: Escalamiento;
  tienda: string;
};

function bajada(escalamiento: Escalamiento, tienda: string): string {
  switch (escalamiento.via) {
    case 'concilianet':
      return 'Profeco cita a la empresa a conciliar en línea. Es gratis. Lo envías tú desde tu cuenta de Concilianet; nosotros te dejamos todo escrito.';
    case 'telefono_consumidor':
      return `No encontramos a ${tienda} en la lista de Concilianet. Llama al Teléfono del Consumidor (55 5568 8722) y ten este texto a mano.`;
    case 'sernac_portal':
      return 'El SERNAC le pide una respuesta a la empresa. Es gratis. Lo envías tú con tu ClaveÚnica; nosotros te dejamos todo escrito.';
  }
}

/** El reclamo ante el organismo, ya escrito: texto para copiar, qué adjuntar, pasos y portal. */
export function TextoEscalamiento({ casoId, escalamiento, tienda }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <p>{bajada(escalamiento, tienda)}</p>

      <div className="flex flex-col gap-2.5">
        <p className="max-h-80 overflow-y-auto whitespace-pre-line break-words rounded-xl border border-borde bg-papel p-3.5 leading-relaxed" tabIndex={0}>
          {escalamiento.texto}
        </p>
        <BotonCopiar texto={escalamiento.texto} etiqueta="Copiar texto" />
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="titulo-adjuntar">
        <h3 id="titulo-adjuntar" className="font-bold">Qué adjuntar</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {escalamiento.documentos.map(d => <li key={d}>{d}</li>)}
        </ul>
        <a href={urlPdf(casoId)} target="_blank" rel="noopener noreferrer" className="enlace self-start">Descargar PDF</a>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="titulo-pasos">
        <h3 id="titulo-pasos" className="font-bold">Pasos</h3>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          {escalamiento.pasos.map(p => <li key={p}>{p}</li>)}
        </ol>
      </section>

      {escalamiento.portalUrl && (
        <a href={escalamiento.portalUrl} target="_blank" rel="noopener noreferrer" className="boton">
          Ir a {escalamiento.portalNombre}
        </a>
      )}
    </div>
  );
}
