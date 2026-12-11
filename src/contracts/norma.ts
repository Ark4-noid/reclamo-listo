import type { Fecha, Norma } from './agentes';

/** Norma de L0 verificada en fuente oficial; comparte el mismo NormaId de los casos. */
export type NormaVerificada = Omit<Norma, 'escenarios' | 'requiere'> & {
  citaTextual: string;
  version: string;
  verificadoEl: Fecha;
  salvedades?: readonly string[];
};
