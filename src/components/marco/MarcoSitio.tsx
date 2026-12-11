import type { ReactNode } from 'react';
import { Encabezado } from './Encabezado';
import { Pie } from './Pie';

type Props = {
  children: ReactNode;
  /** Contador de «Mis casos». */
  casos?: number;
};

/**
 * Marco común de todas las páginas: «Saltar al contenido», encabezado, contenido y pie.
 * Cada página pone su propio <main>; el marco solo le da el destino del salto.
 */
export function MarcoSitio({ children, casos }: Props) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <Encabezado casos={casos} />
      <div id="contenido" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </div>
      <Pie />
    </div>
  );
}
