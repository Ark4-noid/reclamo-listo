import type { ReactNode } from 'react';

type Props = { children: ReactNode };

/** Un ejemplo dentro de la guía. Siempre lleva el rótulo: los datos son ficticios. */
export function EjemploGuia({ children }: Props) {
  return (
    <div className="rounded-[14px] border border-dashed border-line bg-surface-2 p-4">
      <p className="pb-1 text-[0.8125rem] font-bold tracking-[0.08em] text-muted uppercase">Ejemplo ficticio</p>
      <p>{children}</p>
    </div>
  );
}
