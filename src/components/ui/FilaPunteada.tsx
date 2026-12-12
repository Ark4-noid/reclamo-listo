import type { ReactNode } from 'react';

type PropsLista = { children: ReactNode; className?: string };

/** Lista de datos del caso: una fila por dato, separadas por una línea punteada. */
export function ListaPunteada({ children, className }: PropsLista) {
  return <dl className={['flex flex-col', className].filter(Boolean).join(' ')}>{children}</dl>;
}

type PropsFila = {
  etiqueta: string;
  /** El valor. Si no se leyó, escribe «No lo encontré»: una fila no queda vacía. */
  children: ReactNode;
};

/** Fila clave-valor (libro de marca 2.0): etiqueta en gris a la izquierda y valor en 700 a la derecha. */
export function FilaPunteada({ etiqueta, children }: PropsFila) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-line py-2 first:pt-0 last:border-b-0 last:pb-0">
      <dt className="shrink-0 text-[15px] text-muted">{etiqueta}</dt>
      <dd className="min-w-0 text-right font-bold break-words">{children}</dd>
    </div>
  );
}
