import type { ErrorCobro } from './tipos';

export function error(codigo: string, campo: string, mensaje: string): ErrorCobro {
  return { codigo, campo, mensaje, seRecupera: true };
}
export function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor) &&
    (Object.getPrototypeOf(valor) === Object.prototype || Object.getPrototypeOf(valor) === null);
}
export function propia<T extends object>(tabla: T, valor: unknown): valor is keyof T {
  return typeof valor === 'string' && Object.hasOwn(tabla, valor);
}
export function campos(valor: Record<string, unknown>, permitidos: readonly string[]): ErrorCobro | null {
  if (Object.keys(valor).some(k => !permitidos.includes(k))) {
    return error('DATO_NO_PERMITIDO', 'entrada', 'Incluye solo los campos del núcleo y los últimos cuatro dígitos; nunca una cuenta o tarjeta completa.');
  }
  return null;
}
export function textoSeguro(valor: unknown, maximo = 80): valor is string {
  return typeof valor === 'string' && valor.trim().length > 0 && valor.length <= maximo &&
    (valor.normalize('NFKC').match(/\p{Nd}/gu)?.length ?? 0) < 8 && !/[\p{Cc}\p{Cf}]/u.test(valor);
}
export function ultimosValidos(valor: unknown): boolean {
  return valor === undefined || (typeof valor === 'string' && /^\d{4}$/.test(valor));
}
export function fechaValida(valor: unknown): valor is string {
  // A bounded calendar also prevents overflow while calculating future deadlines.
  if (typeof valor !== 'string' || !/^(?:19|20|21)\d{2}-\d{2}-\d{2}$/.test(valor)) return false;
  const ms = Date.parse(`${valor}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === valor;
}
export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}
export function diasEntre(a: string, b: string): number {
  return (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;
}
export function sumarBancarios(fecha: string, dias: number, feriados: readonly string[]): string {
  let actual = fecha;
  for (let pendientes = dias; pendientes > 0;) {
    actual = sumarDias(actual, 1);
    const dia = new Date(`${actual}T00:00:00Z`).getUTCDay();
    if (dia !== 0 && dia !== 6 && !feriados.includes(actual)) pendientes--;
  }
  return actual;
}
export function normalizar(comercio: string): string {
  return comercio.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toUpperCase();
}
