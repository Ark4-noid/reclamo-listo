// Cálculo de plazos legales. Fuente: docs/spec/04-base-legal.md, sección 2 («Escenarios»).
import type { CalcularPlazo, Fecha, Pais, ReglaPlazo } from '@/contracts';
import { diasEntre, sumarMeses } from '@/lib/fechas';

/** Regla de plazo de cada país. La de Chile existe en el contrato, pero no está construida. */
export const REGLA_DE_PAIS: Readonly<Record<Pais, ReglaPlazo>> = {
  MX: 'reclamo_art93_mx',
  CL: 'garantia_legal_cl',
};

/**
 * `reclamo_art93_mx`: dos meses desde la recepción del producto (art. 93 LFPC). El último día
 * del plazo todavía cuenta: vence cuando `hoy` es posterior a la fecha límite.
 */
export const plazo: CalcularPlazo = (e, hoy) => {
  if (e.regla !== 'reclamo_art93_mx') {
    // Chile se construye solo después del hito H2 (07-plan-construccion.md §3, paso 8).
    throw new Error(`plazo: la regla ${e.regla} no está construida`);
  }
  const desde: Fecha = e.fechaRecepcion;
  const fechaLimite = sumarMeses(desde, 2);
  const diasRestantes = diasEntre(hoy, fechaLimite);
  return { desde, fechaLimite, diasRestantes, vencido: diasRestantes < 0 };
};
