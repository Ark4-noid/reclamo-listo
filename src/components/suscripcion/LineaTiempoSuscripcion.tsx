import { Bell, Check, CreditCard } from 'lucide-react';
import { Tarjeta } from '../ui/Tarjeta';
import type { HitoSuscripcion } from './textosSuscripcion';

const ICONO = { hecho: Check, pendiente: Bell, eventual: CreditCard } as const;
const PUNTO = {
  hecho: 'bg-done-bg text-done-fg',
  pendiente: 'bg-accent text-on-accent',
  eventual: 'bg-surface-2 text-muted',
} as const;

/** Hoy · el día del aviso · el día del cobro, como una línea vertical. */
export function LineaTiempoSuscripcion({ hitos }: { hitos: readonly HitoSuscripcion[] }) {
  return (
    <Tarjeta como="section" aria-label="Qué pasa y cuándo">
      <ol className="grid">
        {hitos.map((hito, i) => {
          const Icono = ICONO[hito.estado];
          const ultimo = i === hitos.length - 1;
          return (
            <li key={i} className={`relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 ${ultimo ? '' : 'pb-4'}`}>
              {!ultimo && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-line" />}
              <span aria-hidden className={`grid size-7 place-items-center rounded-full ${PUNTO[hito.estado]}`}>
                <Icono className="size-4" strokeWidth={2.25} />
              </span>
              <p className="min-w-0 break-words">
                <b className="block">{hito.cuando}</b>
                <span className="text-[15px] text-muted">{hito.texto}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </Tarjeta>
  );
}
