'use client';

import { useSyncExternalStore } from 'react';

// Corte `lg` de docs/spec/v2/02-ui-responsiva.md §1. Se mira el ancho de la ventana, nunca el agente de usuario.
const CONSULTA = '(min-width: 1024px)';

function suscribir(avisar: () => void): () => void {
  const lista = window.matchMedia(CONSULTA);
  lista.addEventListener('change', avisar);
  return () => lista.removeEventListener('change', avisar);
}

/**
 * true desde 1024 px. La aprobación lo usa para poner una sola vez lo que cambia de lugar entre los dos
 * layouts (el botón principal y «Lo que entendimos»): así no hay dos copias del mismo control en la página.
 * En el servidor es false (celular primero); la pantalla solo existe en el cliente, tras leer el caso.
 */
export function useEsEscritorio(): boolean {
  return useSyncExternalStore(suscribir, () => window.matchMedia(CONSULTA).matches, () => false);
}
