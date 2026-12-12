'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Marca en <html>: el movimiento ya tomó el control.
 * Vale «» mientras el héroe entra y «listo» cuando quedó en su estado final (las pruebas miden ese estado).
 */
const MARCA = 'data-rl-mov';
const LISTO = 'listo';
const SUAVE = 'power3.out';

const todos = (selector: string, raiz: ParentNode) => Array.from(raiz.querySelectorAll<HTMLElement>(selector));

/** Lo que al montar ya está en pantalla no se esconde: se queda como vino del servidor. */
const bajoElPliegue = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92;

/**
 * Entrada del héroe en secuencia: todo menos el rótulo y el título (el título es el LCP). Solo ocurre en una
 * navegación interna, donde React acaba de crear las piezas y el fundido parte sin salto. En una carga completa
 * el héroe ya está pintado y no se esconde: no espera al script.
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

/**
 * Escenas del héroe: el papel de cada viñeta queda meciéndose apenas. En una navegación interna, además, las
 * viñetas entran en cadena; en una carga completa ya están pintadas y no se esconden.
 * Va antes de `entradaHeroe`, que es quien marca que el movimiento tomó el control.
 */
function escenas(landing: HTMLElement): void {
  const vinetas = todos('[data-escena]', landing);
  if (!vinetas.length) return;
  const cargaCompleta = !document.documentElement.hasAttribute(MARCA);
  const enEspera = vinetas[0]?.getAnimations().length !== 0;
  if (!cargaCompleta || enEspera) {
    gsap.fromTo(
      vinetas,
      { opacity: 0, y: 22, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'back.out(1.4)', stagger: 0.1, delay: 0.15, clearProps: 'opacity,transform' },
    );
  }
  todos('[data-papel]', landing).forEach((papel, i) => {
    gsap.fromTo(
      papel,
      { rotate: -2, y: 0 },
      { rotate: 2, y: -5, duration: 3.2 + i * 0.5, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: i * 0.3 },
    );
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
 * marcados (`data-escena`, `data-papel`, `data-revela`, `data-asoma`) y los anima con GSAP. Solo `transform` y `opacity`.
 * Con `prefers-reduced-motion` no hace nada: la página queda como la mandó el servidor.
 */
export function MovimientoLanding() {
  useGSAP(() => {
    const landing = document.querySelector<HTMLElement>('[data-landing]');
    if (!landing) return;
    gsap.registerPlugin(ScrollTrigger);
    const medios = gsap.matchMedia();
    medios.add('(prefers-reduced-motion: no-preference)', () => {
      escenas(landing);
      entradaHeroe();
      revelado(landing);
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
