import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Bajada bajo el título (.lead del boceto). */
  bajada?: ReactNode;
  className?: string;
};

/** Título de pantalla: 28 px en celular, 34 px en escritorio, con su bajada opcional. */
export function TituloPantalla({ children, bajada, className }: Props) {
  return (
    <div className={['flex flex-col gap-2.5', className].filter(Boolean).join(' ')}>
      <h1 className="text-3xl font-bold tracking-[-0.02em] text-balance lg:text-4xl">{children}</h1>
      {bajada && <p className="max-w-[60ch] text-lg text-pretty text-muted">{bajada}</p>}
    </div>
  );
}
