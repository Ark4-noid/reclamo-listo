'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import css from './landing.module.css';

type Props = { children: ReactNode; className?: string; id?: string; etiqueta?: string };

/**
 * Sección que marca, una vez, cuándo cruza el 15 % de la vista (`data-revelar`). Hoy la usa solo S5,
 * para que la carta entre en 3D al llegar (§4.5). Llega visible desde el servidor y solo se marca
 * «oculta» en el navegador si está por debajo de la vista: sin JavaScript o con movimiento reducido se lee igual.
 */
export function Revelar({ children, className, id, etiqueta }: Props) {
  const raiz = useRef<HTMLElement>(null);
  const [fase, setFase] = useState<'quieta' | 'oculta' | 'visible'>('quieta');

  useEffect(() => {
    const el = raiz.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < innerHeight * 0.85) return; // ya a la vista: no se esconde
    setFase('oculta');
    const io = new IntersectionObserver(
      entradas => {
        if (entradas.some(e => e.isIntersecting)) {
          setFase('visible');
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={raiz} id={id} aria-labelledby={etiqueta} data-revelar={fase} className={[css.seccion, className].filter(Boolean).join(' ')}>
      {children}
    </section>
  );
}
