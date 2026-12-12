'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Marca en <html>: el movimiento ya tomó el control y la espera en CSS del héroe (landing.module.css) se apaga.
 * Vale «» mientras el héroe entra y «listo» cuando quedó en su estado final (las pruebas miden ese estado).
 */
const MARCA = 'data-rl-mov';
const LISTO = 'listo';
const SUAVE = 'power3.out';

const todos = (selector: string, raiz: ParentNode) => Array.from(raiz.querySelectorAll<HTMLElement>(selector));

/** Lo que al montar ya está en pantalla no se esconde: se queda como vino del servidor. */
const bajoElPliegue = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92;

/**
 * Entrada del héroe en secuencia: todo menos el rótulo y el título, que se pintan de inmediato (el título es el LCP).
 * En una carga completa la espera en CSS las tiene escondidas hasta aquí; si esa espera ya venció (hidratación lenta)
 * no se vuelven a esconder. En una navegación interna React las acaba de crear y el fundido parte sin salto.
 */
function entradaHeroe(): void {
  const zona = document.getElementById('entrada');
  const piezas = Array.from(zona?.parentElement?.children ?? []).filter(
    (el, i): el is HTMLElement => el instanceof HTMLElement && i > 0 && el.tagName !== 'H1' && !el.querySelector('h1'),
  );
  const html = document.documentElement;
  const cargaCompleta = !html.hasAttribute(MARCA);
  const enEspera = piezas[0]?.getAnimations().length !== 0;
  if (!piezas.length || (cargaCompleta && !enEspera)) {
    html.setAttribute(MARCA, LISTO);
    return;
  }
  html.setAttribute(MARCA, '');
  gsap.fromTo(
    piezas,
    { opacity: 0, y: 14 },
    {
      opacity: 1,
      y: 0,
      duration: 0.5,
      ease: SUAVE,
      stagger: 0.07,
      clearProps: 'opacity,transform',
      onComplete: () => html.setAttribute(MARCA, LISTO),
    },
  );
}

/** Revelado de los bloques al hacer scroll: suben 20 px y aparecen, una vez; los que entran juntos, en cadena. */
function revelado(landing: HTMLElement): void {
  const bloques = todos('[data-revela]', landing).filter(bajoElPliegue);
  if (!bloques.length) return;
  gsap.set(bloques, { opacity: 0, y: 20 });
  ScrollTrigger.batch(bloques, {
    start: 'top 90%',
    once: true,
    onEnter: lote =>
      gsap.to(lote, { opacity: 1, y: 0, duration: 0.6, ease: SUAVE, stagger: 0.09, overwrite: true, clearProps: 'opacity,transform' }),
  });
}

/** Caminos: cada tarjeta se enciende al entrar: sube, el disco de su ícono se llena y el ícono cae en su sitio. */
function caminos(landing: HTMLElement): void {
  const tarjetas = todos('[data-camino]', landing).filter(bajoElPliegue);
  if (!tarjetas.length) return;
  gsap.set(tarjetas, { opacity: 0, y: 24 });
  for (const t of tarjetas) {
    gsap.set(todos('[data-camino-luz]', t), { scale: 0 });
    gsap.set(todos('[data-camino-icono]', t), { scale: 0.5, rotate: -14, opacity: 0 });
  }
  ScrollTrigger.batch(tarjetas, {
    start: 'top 88%',
    once: true,
    onEnter: lote =>
      lote.forEach((t, i) => {
        gsap
          .timeline({ delay: i * 0.14, defaults: { overwrite: true } })
          .to(t, { opacity: 1, y: 0, duration: 0.5, ease: SUAVE, clearProps: 'opacity,transform' })
          .to(todos('[data-camino-luz]', t), { scale: 1, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform' }, '-=0.3')
          .to(
            todos('[data-camino-icono]', t),
            { scale: 1, rotate: 0, opacity: 1, duration: 0.45, ease: 'back.out(2.2)', clearProps: 'opacity,transform' },
            '-=0.4',
          );
      }),
  });
}

/** Cierre: los siete se asoman de izquierda a derecha. */
function asomados(landing: HTMLElement): void {
  const caras = todos('[data-asoma]', landing).filter(bajoElPliegue);
  if (!caras.length) return;
  gsap.set(caras, { opacity: 0, y: 28 });
  ScrollTrigger.batch(caras, {
    start: 'top 96%',
    once: true,
    onEnter: lote =>
      gsap.to(lote, { opacity: 1, y: 0, duration: 0.55, ease: 'back.out(1.6)', stagger: 0.06, overwrite: true, clearProps: 'opacity,transform' }),
  });
}

/**
 * El movimiento de la landing, en un solo componente cliente que no pinta nada: busca el héroe y los bloques
 * marcados (`data-revela`, `data-camino`, `data-asoma`) y los anima con GSAP. Solo `transform` y `opacity`.
 * Con `prefers-reduced-motion` no hace nada: la página queda como la mandó el servidor.
 */
export function MovimientoLanding() {
  useGSAP(() => {
    const landing = document.querySelector<HTMLElement>('[data-landing]');
    if (!landing) return;
    gsap.registerPlugin(ScrollTrigger);
    const medios = gsap.matchMedia();
    medios.add('(prefers-reduced-motion: no-preference)', () => {
      entradaHeroe();
      revelado(landing);
      caminos(landing);
      asomados(landing);
    });
    // Con movimiento reducido no hubo entrada: la página ya está en su estado final.
    const html = document.documentElement;
    if (!html.hasAttribute(MARCA)) html.setAttribute(MARCA, LISTO);
    return () => {
      medios.revert();
      html.setAttribute(MARCA, LISTO);
    };
  });
  return null;
}
