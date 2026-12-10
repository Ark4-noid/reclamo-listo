// Cuándo se anuncia el recordatorio antes de aprobar (docs/spec/05-ui.md, sección 3.2).
import type { Fecha, Pais } from '@/contracts';
import { hoyEn, sumarDiasHabiles } from '@/lib/fechas';

export const DIAS_HABILES_RECORDATORIO = 5;

/**
 * `seguimientoPrevisto` de la lectura del caso, si el servidor lo entrega: la fecha y hora en que
 * programará el recordatorio. Todavía no está en el contrato, así que se lee con cuidado.
 */
export function leerSeguimientoPrevisto(respuesta: unknown): string | null {
  if (typeof respuesta !== 'object' || respuesta === null) return null;
  const valor = (respuesta as { seguimientoPrevisto?: unknown }).seguimientoPrevisto;
  return typeof valor === 'string' && Number.isFinite(Date.parse(valor)) ? valor : null;
}

/** Día del recordatorio: el que prevé el servidor o, si no lo dice, cinco días hábiles desde hoy. */
export function fechaRecordatorio(pais: Pais, previsto: string | null, ahora: Date): Fecha {
  if (previsto !== null) return hoyEn(pais, new Date(previsto));
  return sumarDiasHabiles(hoyEn(pais, ahora), DIAS_HABILES_RECORDATORIO);
}
