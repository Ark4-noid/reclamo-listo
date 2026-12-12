import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /**
   * Palabra o frase del título que va en cursiva (`<em>`, color `--ui-brand-text`).
   * Solo aplica si `children` es un texto y la contiene tal cual; se marca la primera aparición.
   * Con un título armado a mano, escribe el `<em>` directo en `children`.
   */
  destacada?: string;
  /** Bajada bajo el título (.lead del boceto). */
  bajada?: ReactNode;
  className?: string;
};

function conCursiva(children: ReactNode, destacada?: string): ReactNode {
  if (!destacada || typeof children !== 'string') return children;
  const inicio = children.indexOf(destacada);
  if (inicio < 0) return children;
  return (
    <>
      {children.slice(0, inicio)}
      <em>{destacada}</em>
      {children.slice(inicio + destacada.length)}
    </>
  );
}

/**
 * Título de pantalla (libro de marca 2.0): Instrument Serif 400, 34 px en celular y 40 px desde 640 px
 * (desde 1024 px manda la regla global de H1, 44 px). El peso, la familia y el tracking de −0,01 em vienen
 * de la regla base de `h1`; la cursiva de marca, de `h1 em` (globals.css).
 */
export function TituloPantalla({ children, destacada, bajada, className }: Props) {
  return (
    <div className={['flex flex-col gap-2.5', className].filter(Boolean).join(' ')}>
      <h1 className="text-4xl text-balance sm:text-[2.5rem] sm:leading-[2.75rem]">{conCursiva(children, destacada)}</h1>
      {bajada && <p className="max-w-[60ch] text-lg text-pretty text-muted">{bajada}</p>}
    </div>
  );
}
