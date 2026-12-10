// Agentes reales. Se construyen en los pasos 4 a 7 del paquete 1 (docs/spec/07-plan-construccion.md §3).
// Mientras tanto cada uno falla de forma explícita: una corrida con ellos termina en ERROR_INTERNO.
import { ErrorAgente, type AgenteId } from '@/contracts';
import type { Agentes } from './tipos';

export type { Agentes } from './tipos';

function pendiente(agente: AgenteId) {
  return async (): Promise<never> => {
    throw new ErrorAgente('ERROR_INTERNO', { seRecupera: false, agente, mensaje: `El agente ${agente} todavía no está construido` });
  };
}

export const agentes: Agentes = {
  escucha: pendiente('escucha'),
  lector: pendiente('lector'),
  derechos: pendiente('derechos'),
  detective: pendiente('detective'),
  redactor: pendiente('redactor'),
  revisor: pendiente('revisor'),
};
