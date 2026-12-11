import { Check, TriangleAlert } from 'lucide-react';
import { resumenTarjeta, type Tarjeta } from '../reductorEventos';
import { AGENTES } from '../textos';

/** Una línea de una etapa terminada (.line del boceto): «Lector · Coppel · 21 nov · $8,999.00». */
export function LineaResumen({ tarjeta }: { tarjeta: Tarjeta }) {
  const resumen = resumenTarjeta(tarjeta);
  const conProblema = tarjeta.estado === 'problema';
  const respaldo = tarjeta.aviso !== null && !conProblema;
  return (
    <span className="flex items-start gap-2.5">
      {conProblema || respaldo
        ? <TriangleAlert aria-hidden className={`mt-0.5 size-[18px] shrink-0 ${conProblema ? 'text-error-fg' : 'text-turn-fg'}`} />
        : tarjeta.estado === 'listo' && <Check aria-hidden className="mt-0.5 size-[18px] shrink-0 text-done-fg" strokeWidth={2.5} />}
      <span className="min-w-0 break-words">
        <b>{AGENTES[tarjeta.agente].nombre}</b>
        {resumen && <span className="text-muted"> · {resumen}</span>}
      </span>
    </span>
  );
}
