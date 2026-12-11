import { useState } from 'react';
import { leerPersona } from '../borrador';
import { BORRADOR_VACIO, type BorradorPersona } from './reglasAprobacion';

/** Lee nombre y correo recordados en este navegador (solo en el cliente). */
export function borradorInicial(): BorradorPersona {
  return typeof window === 'undefined' ? BORRADOR_VACIO : leerPersona();
}

/**
 * Lo escrito en «Tus datos» vive en el contenedor del caso, no en la pantalla de aprobación: si el caso pasa por
 * `procesando` (p. ej. tras un 409 del país, R17) la aprobación se desmonta, y al volver lo escrito sigue ahí.
 * Solo en memoria: al navegador va únicamente al aprobar (`guardarPersona`, el «recordar» que ya existe).
 */
export function useBorradorPersona() {
  return useState<BorradorPersona>(borradorInicial);
}
