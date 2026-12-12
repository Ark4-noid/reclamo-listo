import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

type Props = { titulo: string; children: ReactNode; className?: string };

/** Bloque plegado de la marca: tarjeta de radio 20, resumen de 48 px y flecha que gira al abrir. */
export function Plegable({ titulo, children, className }: Props) {
  return (
    <details className={['group rounded-lg border border-line bg-surface', className].filter(Boolean).join(' ')}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-lg px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown aria-hidden className="ml-auto size-[18px] shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}
