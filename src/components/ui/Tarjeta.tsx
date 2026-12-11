import type { HTMLAttributes } from 'react';

type Props = HTMLAttributes<HTMLElement> & {
  como?: 'div' | 'section' | 'article' | 'li';
  /** Te toca a ti: borde maíz a la izquierda. */
  turno?: boolean;
  /** Relleno interno de 16 px (20 px desde 1024 px). */
  relleno?: boolean;
};

/** Tarjeta de marca (.rl-card): superficie con borde, que no se funde con el fondo en oscuro. */
export function Tarjeta({ como: Como = 'div', turno, relleno = true, className, ...resto }: Props) {
  return (
    <Como
      className={['rl-card', turno && 'rl-card--turn', relleno && 'p-4 lg:p-5', className].filter(Boolean).join(' ')}
      {...resto}
    />
  );
}
