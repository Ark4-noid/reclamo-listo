'use client';

import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { SEGUNDOS_CUENTA } from './motorEntrada';
import { LEYENDO } from './textosEntrada';

type Props = {
  /** `cuenta`: corre la cuenta de 3 s. `esperando`: la nota terminó y falta leer la foto. */
  modo: 'cuenta' | 'esperando';
  onTerminar: () => void;
  onDeshacer: () => void;
};

/**
 * «Empezamos en 3…» con «Deshacer» (01 §2.4). En celular es una barra fija abajo;
 * desde 1024 px ocupa el pie de la tarjeta. Es `role="status"` y «Deshacer» recibe el foco.
 * Con `prefers-reduced-motion` la barra no se anima: queda el número.
 */
export function BarraDeshacer({ modo, onTerminar, onDeshacer }: Props) {
  const [quedan, setQuedan] = useState(SEGUNDOS_CUENTA);
  const [corriendo, setCorriendo] = useState(false);
  const deshacer = useRef<HTMLButtonElement>(null);
  const terminar = useRef(onTerminar);

  useEffect(() => {
    terminar.current = onTerminar;
  }, [onTerminar]);

  useEffect(() => {
    deshacer.current?.focus();
  }, []);

  useEffect(() => {
    if (modo !== 'cuenta') return;
    const inicio = Date.now();
    setQuedan(SEGUNDOS_CUENTA);
    // La barra se vacía con una transición: se enciende un cuadro después de pintarse llena.
    const cuadro = requestAnimationFrame(() => setCorriendo(true));
    const reloj = setInterval(() => {
      const restantes = SEGUNDOS_CUENTA - Math.floor((Date.now() - inicio) / 1000);
      if (restantes <= 0) {
        clearInterval(reloj);
        terminar.current();
      } else {
        setQuedan(restantes);
      }
    }, 100);
    return () => {
      cancelAnimationFrame(cuadro);
      clearInterval(reloj);
      setCorriendo(false);
    };
  }, [modo]);

  return (
    <div
      role="status"
      data-barra-deshacer={modo}
      className="z-30 grid gap-2.5 bg-turn-bg px-4 pt-3 pb-4 text-turn-fg max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:border-line max-lg:shadow-lg lg:rounded-lg lg:px-4 lg:py-3.5"
    >
      <div className="mx-auto flex w-full max-w-[1120px] items-center gap-3">
        <p className="mr-auto font-display text-lg leading-tight font-bold">
          {modo === 'cuenta' ? (
            <>
              Empezamos en <span className="font-mono tabular-nums">{quedan}</span>…
            </>
          ) : (
            LEYENDO
          )}
        </p>
        <button
          ref={deshacer}
          type="button"
          onClick={onDeshacer}
          className="rl-btn rl-btn--sm border-control bg-surface text-text hover:bg-surface-2"
        >
          <Undo2 aria-hidden />
          Deshacer
        </button>
      </div>
      <div aria-hidden className="mx-auto h-1.5 w-full max-w-[1120px] overflow-hidden rounded-full bg-turn-fg/20">
        {modo === 'cuenta' && (
          <i
            className="block h-full origin-left bg-turn-fg transition-transform ease-linear motion-reduce:hidden"
            style={{ transform: corriendo ? 'scaleX(0)' : 'scaleX(1)', transitionDuration: corriendo ? `${SEGUNDOS_CUENTA}s` : '0s' }}
          />
        )}
      </div>
    </div>
  );
}
