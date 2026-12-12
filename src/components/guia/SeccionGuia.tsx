import type { ReactNode } from 'react';
import { SECCIONES, type SeccionId } from './secciones';

type Props = { id: SeccionId; children: ReactNode };

/** Una sección de la guía: el ancla, su título (el mismo del índice) y el contenido a ancho de lectura. */
export function SeccionGuia({ id, children }: Props) {
  const titulo = SECCIONES.find(s => s.id === id)?.titulo ?? '';
  return (
    <section id={id} aria-labelledby={`titulo-${id}`} className="grid scroll-mt-6 gap-4 border-t border-line pt-8 [&>p]:max-w-[68ch] [&>ul]:max-w-[68ch] [&>ol]:max-w-[68ch]">
      <h2 id={`titulo-${id}`} className="text-3xl">
        {titulo}
      </h2>
      {children}
    </section>
  );
}
