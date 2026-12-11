import type { Caso, Plazo } from '@/contracts';

/** Plazos con fecha que siguen por delante o que pudieron terminar. */
export function plazosVisibles(plazos: readonly Plazo[]): Plazo[] {
  return plazos.filter(p => p.vence !== null && p.estado !== 'no_aplica' && p.estado !== 'falta_dato');
}

/**
 * Plazos que la aprobación muestra en «Tus plazos» (corte C7): solo con la bandera PLAZOS encendida y si el caso
 * trae alguno con fecha. Con `null` la aprobación no recibe contenido propio y queda igual que sin C7.
 */
export function plazosEnAprobacion(caso: Pick<Caso, 'plazos'>, activa: boolean): Plazo[] | null {
  if (!activa) return null;
  const visibles = plazosVisibles(caso.plazos);
  return visibles.length > 0 ? visibles : null;
}

/** El plazo que conviene mirar primero: el que sigue vigente y vence antes; si ninguno sigue, el primero. */
export function plazoMasProximo(plazos: readonly Plazo[]): Plazo | null {
  const visibles = plazosVisibles(plazos).sort((a, b) => (a.vence ?? '').localeCompare(b.vence ?? ''));
  return visibles.find(p => p.estado === 'vigente' || p.estado === 'por_vencer') ?? visibles[0] ?? null;
}
