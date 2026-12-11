// El equipo de agentes que recibe el orquestador. Las firmas son las del contrato
// (docs/spec/03-agentes.md §3); así las pruebas pueden pasar agentes simulados.
import type { LectorPase } from './lectorPase';
import type { Contexto, Cruce, Derechos, Detective, Escucha, Imagen, LecturaMovimientos, Lector, Pais, Redactor, Revisor } from '@/contracts';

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
  /** `intento` 2 marks the single retry of a run, so the board does not show the same step twice. */
  lectorMovimientos?: (e: { imagen: Imagen; pais: Pais; intento?: number }, c: Contexto) => Promise<LecturaMovimientos>;
  /** C8: lectura propia del pase de abordar. Sin él (dobles de prueba), el vuelo usa el Lector común. */
  lectorPase?: LectorPase;
};
