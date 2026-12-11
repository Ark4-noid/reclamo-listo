/** Topes y reservas de cada etapa, en ms (03-agentes.md §5). */
export const TIEMPOS = {
  escucha: { tope: 20_000, reserva: 60_000 },
  lector: { tope: 20_000, reserva: 60_000 },
  cruce: { tope: 8_000, reserva: 55_000 },
  derechos: { tope: 15_000, reserva: 30_000 },
  detective: { tope: 25_000, reserva: 30_000 },
  redactor: { tope: 20_000, reserva: 10_000 },
  revisor: { tope: 10_000, reserva: 0 },
  correccion: { tope: 15_000, reserva: 10_000 },
  /** La corrección (Redactor v2 + Revisor) solo ocurre si queda al menos esto. */
  minimoParaCorregir: 30_000,
} as const;

