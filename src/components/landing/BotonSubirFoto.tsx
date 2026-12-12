'use client';

import type { MouseEvent } from 'react';
import { Camera } from 'lucide-react';
import css from './landing.module.css';

/** Primer botón visible y habilitado de la zona de foto: «Tomar foto» en celular, «Elegir archivo» en escritorio. */
function botonDeLaZona(): HTMLButtonElement | null {
  const botones = document.querySelectorAll<HTMLButtonElement>('#entrada [data-zona] button:not(:disabled)');
  return Array.from(botones).find(b => b.offsetParent !== null) ?? null;
}

/** S9 · «Subir una foto»: un enlace a #entrada que lleva el foco a la zona de foto (no abre el selector). */
export function BotonSubirFoto() {
  const ir = (e: MouseEvent<HTMLAnchorElement>) => {
    const boton = botonDeLaZona();
    if (!boton) return; // sin zona a la vista, el ancla hace lo suyo
    e.preventDefault();
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('entrada')?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'center' });
    boton.focus({ preventScroll: true });
    history.replaceState(null, '', '#entrada');
  };

  return (
    <a href="#entrada" onClick={ir} className={`rl-btn rl-btn--primary ${css.botonCierre}`}>
      <Camera aria-hidden />
      Subir una foto
    </a>
  );
}
