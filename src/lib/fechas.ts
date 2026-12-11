// Fechas de calendario ('AAAA-MM-DD') y montos. Código puro: no depende de la zona horaria
// del servidor ni de Intl (salvo `hoyEn`, que necesita la zona del país).
import type { Fecha, Moneda, Pais, PlazoRespuestaCarta } from '@/contracts';
import { PAISES } from './paises';

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

const MS_DIA = 86_400_000;

function partes(fecha: Fecha): { a: number; m: number; d: number } {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!r) throw new Error(`Fecha inválida: ${fecha}`);
  return { a: Number(r[1]), m: Number(r[2]), d: Number(r[3]) };
}

function aUtc(fecha: Fecha): number {
  const { a, m, d } = partes(fecha);
  return Date.UTC(a, m - 1, d);
}

function deUtc(ms: number): Fecha {
  return new Date(ms).toISOString().slice(0, 10);
}

function diasDelMes(a: number, m: number): number {
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** Suma días de calendario. */
export function sumarDias(fecha: Fecha, dias: number): Fecha {
  return deUtc(aUtc(fecha) + dias * MS_DIA);
}

/** Suma días hábiles: de lunes a viernes, sin feriados (simplificación del MVP). */
export function sumarDiasHabiles(fecha: Fecha, dias: number): Fecha {
  let ms = aUtc(fecha);
  let faltan = dias;
  while (faltan > 0) {
    ms += MS_DIA;
    const diaSemana = new Date(ms).getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) faltan -= 1;
  }
  return deUtc(ms);
}

/** Días hábiles entre el envío de la carta y el recordatorio de seguimiento. */
export const DIAS_HABILES_SEGUIMIENTO = 5;

/**
 * Instante del recordatorio de seguimiento para una carta enviada en `ahora`. Regla única:
 * la usa el Mensajero al programar el aviso y `GET /api/casos/:id` al anunciarlo antes de aprobar.
 * FOLLOWUP_SECONDS overrides the requested reply time; absent policy keeps five business days.
 */
export function instanteSeguimiento(ahora: Date, pais: Pais, segundos?: number, plazo?: PlazoRespuestaCarta): Date {
  if (segundos) return new Date(ahora.getTime() + segundos * 1000);
  if (plazo?.unidad === 'naturales') return new Date(ahora.getTime() + plazo.dias * MS_DIA);
  const hoy = hoyEn(pais, ahora);
  return new Date(ahora.getTime() + diasEntre(hoy, sumarDiasHabiles(hoy, plazo?.dias ?? DIAS_HABILES_SEGUIMIENTO)) * MS_DIA);
}

/** Suma meses de calendario. Si el día no existe en el mes de destino, usa su último día (31 dic + 2 → 28 feb). */
export function sumarMeses(fecha: Fecha, meses: number): Fecha {
  const { a, m, d } = partes(fecha);
  const indice = a * 12 + (m - 1) + meses;
  const anio = Math.floor(indice / 12);
  const mes = (indice % 12 + 12) % 12 + 1;
  const dia = Math.min(d, diasDelMes(anio, mes));
  return deUtc(Date.UTC(anio, mes - 1, dia));
}

/** Días de calendario desde `desde` hasta `hasta`. Negativo si `hasta` es anterior. */
export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_DIA);
}

/** '21 de noviembre de 2026' */
export function fechaLarga(fecha: Fecha): string {
  const { a, m, d } = partes(fecha);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** '21 de noviembre' */
export function fechaSinAnio(fecha: Fecha): string {
  const { m, d } = partes(fecha);
  return `${d} de ${MESES[m - 1]}`;
}

/** '21 nov 2026' */
export function fechaCorta(fecha: Fecha): string {
  const { a, m, d } = partes(fecha);
  return `${d} ${MESES[m - 1]?.slice(0, 3)} ${a}`;
}

function agrupar(entero: string, separador: string): string {
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, separador);
}

/** Importe con el formato del país: MXN → '$8,999.00' · CLP → '$59.990'. */
export function monto(valor: number, moneda: Moneda): string {
  if (moneda === 'CLP') return `$${agrupar(String(Math.round(valor)), '.')}`;
  const [entero = '0', decimales = '00'] = valor.toFixed(2).split('.');
  return `$${agrupar(entero, ',')}.${decimales}`;
}

/** Importe con el código de moneda: '$8,999.00 MXN'. */
export function montoConMoneda(valor: number, moneda: Moneda): string {
  return `${monto(valor, moneda)} ${moneda}`;
}

/** Fecha de calendario de un instante en la zona horaria del país. */
export function hoyEn(pais: Pais, ahora: Date): Fecha {
  const formato = new Intl.DateTimeFormat('en-CA', {
    timeZone: PAISES[pais].zonaHoraria, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const p = Object.fromEntries(formato.formatToParts(ahora).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Fecha de calendario (UTC) de una marca de tiempo ISO. */
export function fechaDe(iso: string): Fecha {
  return iso.slice(0, 10);
}
