import type { ReactNode } from 'react';
import css from './landing.module.css';

type Props = { id?: string; etiqueta: string; className?: string; children: ReactNode };

/** Una sección de la landing: 56 px arriba y abajo en celular, 88 px en escritorio. */
export function Seccion({ id, etiqueta, className, children }: Props) {
  return (
    <section id={id} aria-labelledby={etiqueta} className={[css.seccion, className].filter(Boolean).join(' ')}>
      {children}
    </section>
  );
}
