import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

type Props = { titulo: string; children: ReactNode; className?: string };

/** Bloque plegado de la marca: el resumen mide 48 px y la flecha gira al abrir. */
export function Plegable({ titulo, children, className }: Props) {
  return (
    <details className={['group rounded-md border border-line bg-surface', className].filter(Boolean).join(' ')}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3.5 py-3 font-bold [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown aria-hidden className="ml-auto size-[18px] shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid gap-3 px-3.5 pb-3.5">{children}</div>
    </details>
  );
}
