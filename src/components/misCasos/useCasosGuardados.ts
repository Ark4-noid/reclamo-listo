'use client';

import { useSyncExternalStore } from 'react';
import type { CasoGuardado } from '@/contracts';
import { almacenDisponible, instantaneaCasos, suscribirCasos } from './casosGuardados';

const sinServidor = () => null;
const nunca = () => () => undefined;

/** Casos guardados en este navegador. `null` mientras se dibuja en el servidor (todavía no se sabe). */
export function useCasosGuardados(): CasoGuardado[] | null {
  return useSyncExternalStore(suscribirCasos, instantaneaCasos, sinServidor);
}

/** ¿Este navegador guarda la lista? `null` en el servidor. */
export function useAlmacenDisponible(): boolean | null {
  return useSyncExternalStore(nunca, almacenDisponible, sinServidor);
}
