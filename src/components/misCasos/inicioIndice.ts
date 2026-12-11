import type { Fecha } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';

/**
 * Primer día con altas en el índice por correo (R4; commit 5e5cd7a, 11 de diciembre de 2026). Antes la frase usaba
 * el día supuesto del despliegue (12 de diciembre), que en una prueba del 11 prometía una fecha futura.
 */
export const INICIO_INDICE_CORREO: Fecha = '2026-12-11';

/** Fecha de hoy en la zona horaria de quien mira (el navegador), no en UTC. */
export function hoyLocal(ahora: Date = new Date()): Fecha {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}` as Fecha;
}

/** Nunca promete una fecha futura: si hoy es anterior al inicio del índice, la frase no nombra fecha. */
export function textoDesdeIndice(hoy: Fecha, inicio: Fecha = INICIO_INDICE_CORREO): string {
  if (hoy < inicio) return 'Encuentra los casos que hiciste con este correo.';
  return `Encuentra los casos que hiciste desde el ${fechaSinAnio(inicio)}.`;
}
