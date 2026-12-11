import type { ReactNode } from 'react';
import css from './landing.module.css';

type Props = { id: string; titulo: string; children?: ReactNode };

/** H2 y su bajada. Sin rótulo: el único va en el héroe (direccion.md §11.6). */
export function EncabezadoSeccion({ id, titulo, children }: Props) {
  return (
    <header className={css.encabezado}>
      <h2 id={id} className={css.h2}>
        {titulo}
      </h2>
      {children && <p className={css.bajada}>{children}</p>}
    </header>
  );
}
