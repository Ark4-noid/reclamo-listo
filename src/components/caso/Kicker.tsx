import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Nivel del título. Por defecto, un título de sección (h2). */
  como?: 'h2' | 'h3' | 'p';
  id?: string;
  className?: string;
};

/** Rótulo de bloque del boceto (.kicker): mayúsculas chicas y espaciadas, en gris. */
export function Kicker({ children, como: Como = 'h2', id, className }: Props) {
  return (
    <Como
      id={id}
      className={['font-sans text-[13px] leading-tight font-bold tracking-[0.06em] text-muted uppercase', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </Como>
  );
}
