import { ChevronDown, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Tarjeta } from '../ui/Tarjeta';

type Props = {
  id: string;
  titulo: string;
  icono: LucideIcon;
  /** Plegado: un `<details>` cerrado (celular). Si no, una tarjeta abierta con su título. */
  plegado: boolean;
  children: ReactNode;
};

/** Bloque de la aprobación que en celular va plegado («Lo que dice la ley», «A dónde va»…). */
export function Plegable({ id, titulo, icono: Icono, plegado, children }: Props) {
  if (!plegado) {
    return (
      <Tarjeta como="section" aria-labelledby={id} className="flex flex-col gap-3">
        <h2 id={id} className="flex items-center gap-2.5 font-sans text-[17px] leading-snug font-bold tracking-normal">
          <Icono aria-hidden className="size-[18px] flex-none text-muted" strokeWidth={2} />
          {titulo}
        </h2>
        {children}
      </Tarjeta>
    );
  }
  return (
    <details className="rl-card group" data-plegable={id}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-lg px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
        <Icono aria-hidden className="size-[18px] flex-none text-muted" strokeWidth={2} />
        <span id={id}>{titulo}</span>
        <ChevronDown aria-hidden className="ml-auto size-[18px] flex-none text-muted transition-transform group-open:rotate-180" strokeWidth={2} />
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}
