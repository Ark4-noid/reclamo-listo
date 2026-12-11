import { Check } from 'lucide-react';
import type { EstadoEtapa } from '../reductorEventos';

const COLOR: Readonly<Record<EstadoEtapa, string>> = {
  pendiente: 'bg-surface-2 text-muted',
  activa: 'bg-accent text-on-accent',
  cerrada: 'bg-done-bg text-done-fg',
};

/** El número de una etapa (.stage-l .n del boceto): maíz la que está en curso, verde con visto la terminada. */
export function NumeroEtapa({ numero, estado }: { numero: number; estado: EstadoEtapa }) {
  return (
    <span aria-hidden className={`grid size-[26px] shrink-0 place-items-center rounded-full text-[14px] font-bold ${COLOR[estado]}`}>
      {estado === 'cerrada' ? <Check className="size-3.5" strokeWidth={3} /> : numero}
    </span>
  );
}
