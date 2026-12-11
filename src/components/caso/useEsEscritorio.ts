'use client';

import { useSyncExternalStore } from 'react';

// Corte `lg` de docs/spec/v2/02-ui-responsiva.md: el escritorio empieza en 1024 px.
const CONSULTA = '(min-width: 1024px)';

function suscribir(avisar: () => void): () => void {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
}

/**
 * ¿La ventana mide 1024 px o más? Solo para las pantallas que cambian de estructura (no solo de clases):
 * así hay un único árbol en el DOM y no se duplica el texto ni las regiones vivas. En el servidor, celular.
 */
export function useEsEscritorio(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );
}
