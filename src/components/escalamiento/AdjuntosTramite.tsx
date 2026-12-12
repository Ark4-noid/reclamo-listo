import { Download } from 'lucide-react';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { conNombreRealDelPdf, nombreArchivoPdf } from '@/lib/nombrePdf';
import { urlPdf } from '../clienteApi';

type Props = {
  casoId: string;
  /** La tienda del caso: de ella sale el nombre con que baja el PDF. */
  tienda: string | null | undefined;
  documentos: readonly string[];
  /** Nivel del título según dónde va. */
  titulo: 'h2' | 'h3';
  idTitulo: string;
};

/** Qué adjuntar ante la autoridad y la carta en PDF. La lista nombra el PDF como de verdad baja, no «reclamo.pdf». */
export function AdjuntosTramite({ casoId, tienda, documentos, titulo: Titulo, idTitulo }: Props) {
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-2.5">
      <Titulo id={idTitulo} className="font-sans text-[13px] leading-tight font-bold tracking-[0.06em] text-muted uppercase">
        Qué adjuntar
      </Titulo>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
        {documentos.map(d => <li key={d}>{conNombreRealDelPdf(d, tienda)}</li>)}
      </ul>
      <a href={urlPdf(casoId)} download={nombreArchivoPdf(tienda)} className={clasesBoton({ variante: 'fantasma', className: 'self-start' })}>
        <Download aria-hidden />
        Descargar PDF
      </a>
    </section>
  );
}
