// Plazo de aclaración ante el banco (art. 23 LTOSF, R14): desde la fecha de corte si se leyó;
// si no, desde la operación, como estimación conservadora que no cierra ninguna vía.
import type { Cobro, Fecha } from '@/contracts';
import { fechaSinAnio, sumarDias } from '@/lib/fechas';
import { calcularPlazosCobro, type PlazoCobro, type PlazosCobro } from '@/services/cobros';

export function fechasDelCobro(cobro: Pick<Cobro, 'movimientos' | 'senalados' | 'fechaCorte'>): { fechaOperacion: Fecha; fechaCorte: Fecha | null } {
  const filas = cobro.movimientos.filter(m => cobro.senalados.includes(m.n));
  const fechaOperacion = filas.map(m => m.fecha).sort()[0] ?? cobro.movimientos[0]?.fecha ?? '2000-01-01';
  const cortes = filas.flatMap(m => (m.fechaCorte ? [m.fechaCorte] : []));
  const corte = cobro.fechaCorte ?? cortes.sort()[0] ?? null;
  return { fechaOperacion, fechaCorte: corte && corte >= fechaOperacion ? corte : null };
}

/** Plazos de la vía del banco en México. null si el núcleo no puede calcularlos (fechas incoherentes). */
export function plazosBanco(cobro: Pick<Cobro, 'movimientos' | 'senalados' | 'fechaCorte'>, hoy: Fecha): PlazosCobro | null {
  const { fechaOperacion, fechaCorte } = fechasDelCobro(cobro);
  const r = calcularPlazosCobro({ pais: 'MX', via: 'banco', fechaOperacion, ...(fechaCorte && fechaCorte <= hoy ? { fechaCorte } : {}) }, hoy);
  return r.resultado;
}

export function plazoAclaracion(cobro: Pick<Cobro, 'movimientos' | 'senalados' | 'fechaCorte'>, hoy: Fecha): PlazoCobro | null {
  return plazosBanco(cobro, hoy)?.plazos.find(p => p.plazo === 'aclaracion') ?? null;
}

/** End of the 90-day clarification window as computed (with the assumed year when the statement shows none). */
export function venceAclaracion(cobro: Pick<Cobro, 'movimientos' | 'senalados' | 'fechaCorte' | 'limite'>, hoy: Fecha): Fecha {
  return plazoAclaracion(cobro, hoy)?.vence ?? cobro.limite ?? sumarDias(fechasDelCobro(cobro).fechaOperacion, 90);
}

/**
 * Deadline text when the statement shows no year (R10, as for any estimated deadline): never states that the
 * request is inside or outside the window. The date is shown as an estimate; if it already passed, the person
 * confirms it with the bank. No route is hidden or closed. Same text in the letter, the PDF, the board and the screen.
 */
export function textoPlazoSinAnio(vence: Fecha, hoy: Fecha): string {
  return vence >= hoy
    ? `Si el cargo es de este año, el plazo de 90 días termina el ${fechaSinAnio(vence)} (estimación).`
    : `Según nuestra estimación, este plazo pudo terminar el ${fechaSinAnio(vence)}. Confírmalo con tu banco al presentar tu solicitud.`;
}
