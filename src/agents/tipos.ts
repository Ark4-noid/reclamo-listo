// El equipo de agentes que recibe el orquestador. Las firmas son las del contrato
// (docs/spec/03-agentes.md §3); así las pruebas pueden pasar agentes simulados.
import type { Cruce, Derechos, Detective, Escucha, Lector, Redactor, Revisor } from '@/contracts';

export type Agentes = {
  escucha: Escucha;
  lector: Lector;
  derechos: Derechos;
  detective: Detective;
  redactor: Redactor;
  /** Solo la revisión de tono y claridad: los validadores de código los corre el orquestador. */
  revisor: Revisor;
  /** Por defecto, el cruce en código de `src/orchestrator/cruce.ts`. */
  cruce?: Cruce;
};
