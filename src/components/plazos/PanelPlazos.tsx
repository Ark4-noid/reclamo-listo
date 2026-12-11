import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { TarjetaPlazo } from './TarjetaPlazo';
import { BAJADA_PLAZOS, TEXTO_SOLO_PLAZOS } from './textosPlazos';

type Props = {
  producto: string | null;
  plazos: readonly Plazo[];
  /** R8: el caso venció y solo quedan los plazos. */
  soloPlazos?: boolean;
  accionDe?: (plazo: Plazo) => ReactNode;
  /** Columna lateral (en celular va después): lo entendido y los avisos. */
  lateral: ReactNode;
  /** Sin fechas calculadas (por ejemplo, un ticket sin fecha legible). */
  sinFechas?: ReactNode;
};

/** «Tus plazos para {producto}»: tarjetas a la izquierda, datos y avisos a la derecha (una columna en celular). */
export function PanelPlazos({ producto, plazos, soloPlazos, accionDe, lateral, sinFechas }: Props) {
  // Un plazo que no aplica no se muestra (EV-63).
  const visibles = plazos.filter(p => p.estado !== 'no_aplica');
  return (
    <div className="flex animate-aparecer flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[28px] font-bold leading-tight lg:text-[34px]">
          {producto ? `Tus plazos para ${producto}` : 'Tus plazos'}
        </h1>
        <p className="text-lg text-muted">{BAJADA_PLAZOS}</p>
        {soloPlazos && (
          <p className="flex items-start gap-2 rounded-xl bg-surface-2 p-3" role="note">
            <Info aria-hidden className="mt-0.5 size-5 flex-none" />
            <span>{TEXTO_SOLO_PLAZOS}</span>
          </p>
        )}
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section aria-label="Tus plazos" className="flex flex-col gap-4">
          {visibles.length === 0 && sinFechas}
          {visibles.map(p => <TarjetaPlazo key={p.id} plazo={p} accion={accionDe?.(p)} />)}
        </section>
        <aside className="flex flex-col gap-4">{lateral}</aside>
      </div>
    </div>
  );
}
