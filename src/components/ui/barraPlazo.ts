import { diasEntre } from '@/lib/fechas';

/** Porcentaje del plazo que queda, entre 0 y 100, para la barra del contador. Null si no se puede calcular. */
export function porcentajeRestante(desde: string, vence: string, dias: number): number | null {
  const total = diasEntre(desde, vence);
  if (!Number.isFinite(total) || total <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((dias / total) * 100)));
}
