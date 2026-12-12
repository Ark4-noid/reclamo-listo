'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, useState, type KeyboardEvent } from 'react';
import { VistaPrevia } from './VistaPrevia';
import type { Pestana } from './textosLanding';
import css from './landing.module.css';

type Props = { pestanas: readonly Pestana[] };

/**
 * «Reclamo Listo para»: una pestaña por tipo de reclamo. A la izquierda, una historia de ejemplo de dos líneas;
 * a la derecha, la vista previa de lo que entrega el equipo. Patrón de pestañas de WAI-ARIA: flechas, Inicio y Fin.
 */
export function PestanasCasos({ pestanas }: Props) {
  const [activa, setActiva] = useState(0);
  const lista = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const primera = useRef(true);
  const actual = pestanas[activa] ?? pestanas[0];

  // Al cambiar de pestaña, la historia y cada resultado entran en cadena. La primera carga no se anima.
  useGSAP(
    () => {
      if (primera.current) {
        primera.current = false;
        return;
      }
      const medios = gsap.matchMedia();
      medios.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '[data-historia], [data-vista-fila]',
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', stagger: 0.06, clearProps: 'opacity,transform' },
        );
      });
      return () => medios.revert();
    },
    { dependencies: [activa], scope: panel },
  );

  if (!actual) return null;

  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = pestanas.length;
    const destino =
      e.key === 'ArrowRight' ? (activa + 1) % n
      : e.key === 'ArrowLeft' ? (activa - 1 + n) % n
      : e.key === 'Home' ? 0
      : e.key === 'End' ? n - 1
      : -1;
    if (destino < 0) return;
    e.preventDefault();
    setActiva(destino);
    lista.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus();
  };

  return (
    <div className={css.pestanas}>
      <div className={css.pestanasBarra} data-revela>
        <p id="rotulo-pestanas" className={css.pestanasRotulo}>
          Reclamo Listo para
        </p>
        <div ref={lista} role="tablist" aria-labelledby="rotulo-pestanas" className={css.pestanasLista} onKeyDown={mover}>
          {pestanas.map(({ id, nombre }, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`pestana-${id}`}
              aria-selected={i === activa}
              aria-controls="panel-pestanas"
              tabIndex={i === activa ? 0 : -1}
              className={css.pestana}
              onClick={() => setActiva(i)}
            >
              {nombre}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={panel}
        role="tabpanel"
        id="panel-pestanas"
        aria-labelledby={`pestana-${actual.id}`}
        tabIndex={0}
        className={css.pestanasPanel}
        data-revela
      >
        <p className={css.historia} data-historia>
          {actual.historia}
        </p>
        <VistaPrevia pestana={actual} />
      </div>
    </div>
  );
}
