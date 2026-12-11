// Ritmo con que el tablero muestra los eventos que llegan juntos. Solo presentación: no cambia
// qué se muestra ni en qué orden. Código puro, sin React ni temporizadores.
import type { EventoCaso } from '@/contracts';

/** Separación entre dos eventos que llegaron juntos. */
export const ENTRE_EVENTOS_MS = 250;
/** Tiempo que se deja a la vista cada paso del Redactor y del Revisor: reales, pasan en un par de segundos. */
export const PASO_VISIBLE_MS = 1_200;
/** Lo más que este ritmo puede atrasar el tablero (y la pantalla de aprobación) frente a mostrar todo cada 250 ms. */
export const MARGEN_RITMO_MS = 2_000;

/** Evento en cola, con el instante en que se habría mostrado separando todo 250 ms. */
export type EventoEnCola = { evento: EventoCaso; base: number };

/** Pasos de la etapa «Escribir»: los que se quedan a la vista más tiempo. */
export function esPasoLento(evento: EventoCaso): boolean {
  return evento.tipo === 'agente.paso' && (evento.agente === 'redactor' || evento.agente === 'revisor');
}

/** Instante base de un evento que llega en `ahora`, dado el del evento anterior. */
export function instanteBase(ahora: number, baseAnterior: number | null): number {
  return baseAnterior === null ? ahora : Math.max(ahora, baseAnterior + ENTRE_EVENTOS_MS);
}

/**
 * Cuánto esperar después de mostrar `actual` en `ahora` antes del evento siguiente.
 * Un paso lento se queda hasta `PASO_VISIBLE_MS`, mientras el atraso acumulado no pase de
 * `MARGEN_RITMO_MS`; lo que quede de margen se reparte entre los pasos lentos que ya esperan en la cola.
 */
export function esperaTras(actual: EventoEnCola, ahora: number, enCola: readonly EventoEnCola[]): number {
  if (!esPasoLento(actual.evento)) return ENTRE_EVENTOS_MS;
  const holgura = Math.max(actual.base + MARGEN_RITMO_MS - ahora, 0);
  const pasos = 1 + enCola.filter(e => esPasoLento(e.evento)).length;
  return ENTRE_EVENTOS_MS + Math.min(PASO_VISIBLE_MS - ENTRE_EVENTOS_MS, Math.floor(holgura / pasos));
}
