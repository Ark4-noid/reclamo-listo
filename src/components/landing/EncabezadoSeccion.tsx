import type { ReactNode } from 'react';
import css from './landing.module.css';

type Props = {
  id: string;
  /** Rótulo sobre el título, en mayúsculas espaciadas. */
  rotulo?: string;
  /** Título en Instrument Serif 400; la palabra que importa va en `<em>` (E.7 del mapeo). */
  titulo: ReactNode;
  /** Bajada: una sola frase. */
  children?: ReactNode;
};

/** Encabezado de sección de la landing: rótulo, H2 serif con cursiva y bajada. Se revela al entrar en pantalla. */
export function EncabezadoSeccion({ id, rotulo, titulo, children }: Props) {
  return (
    <header className={css.encabezado} data-revela>
      {rotulo && <p className={css.rotulo}>{rotulo}</p>}
      <h2 id={id} className={css.h2}>
        {titulo}
      </h2>
      {children && <p className={css.bajada}>{children}</p>}
    </header>
  );
}
