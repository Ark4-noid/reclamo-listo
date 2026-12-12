import type { ReactNode } from 'react';
import css from './landing.module.css';

type Props = { id?: string; etiqueta: string; className?: string; children: ReactNode };

/** Una sección de la landing: 72 px arriba y abajo en celular, 120 px en escritorio, borde superior de 1 px. */
export function Seccion({ id, etiqueta, className, children }: Props) {
  return (
    <section id={id} aria-labelledby={etiqueta} className={[css.seccion, className].filter(Boolean).join(' ')}>
      {children}
    </section>
  );
}
