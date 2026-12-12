'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SECCIONES, type SeccionId } from './secciones';

const ENLACE =
  'flex min-h-11 items-center rounded-[10px] px-3 text-[0.9375rem] font-semibold text-muted no-underline hover:bg-surface-2 hover:text-text aria-[current=location]:bg-surface-2 aria-[current=location]:font-extrabold aria-[current=location]:text-text';

/** La sección que se está leyendo: la última cuyo título ya pasó el tercio superior de la ventana. */
function useSeccionActual(): SeccionId {
  const [actual, setActual] = useState<SeccionId>('video');
  useEffect(() => {
    const medir = () => {
      const limite = window.innerHeight / 3;
      let vista: SeccionId = 'video';
      for (const { id } of SECCIONES) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= limite) vista = id;
      }
      setActual(vista);
    };
    medir();
    window.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    return () => {
      window.removeEventListener('scroll', medir);
      window.removeEventListener('resize', medir);
    };
  }, []);
  return actual;
}

/**
 * Índice de la guía. En escritorio es una columna fija a la izquierda que marca la sección que se lee;
 * en celular, un bloque plegable arriba que se cierra al elegir una sección.
 */
export function IndiceGuia() {
  const actual = useSeccionActual();
  const plegable = useRef<HTMLDetailsElement>(null);

  const lista = (alElegir?: () => void) => (
    <ol className="grid gap-0.5">
      {SECCIONES.map(({ id, titulo }) => (
        <li key={id}>
          <a href={`#${id}`} aria-current={actual === id ? 'location' : undefined} onClick={alElegir} className={ENLACE}>
            {titulo}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details ref={plegable} className="rl-card group lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-bold [&::-webkit-details-marker]:hidden">
          En esta guía
          <ChevronDown aria-hidden className="size-5 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <nav aria-label="En esta guía" className="border-t border-line p-2">
          {lista(() => plegable.current?.removeAttribute('open'))}
        </nav>
      </details>

      <nav aria-label="En esta guía" className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] self-start overflow-y-auto lg:block">
        <p className="px-3 pb-2 text-[0.8125rem] font-bold tracking-[0.08em] text-muted uppercase">En esta guía</p>
        {lista()}
      </nav>
    </>
  );
}
