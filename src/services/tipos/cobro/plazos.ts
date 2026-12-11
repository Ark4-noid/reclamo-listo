// Plazo de aclaración ante el banco (art. 23 LTOSF, R14): desde la fecha de corte si se leyó;
// si no, desde la operación, como estimación conservadora que no cierra ninguna vía.
import type { Cobro, Fecha } from '@/contracts';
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
