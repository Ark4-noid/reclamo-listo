// Base legal, plazos, directorio y datos de escalamiento (docs/spec/04-base-legal.md).
// Solo México: Chile se construye después del hito H2.
export { BASE_MX, FUENTE_LFPC, LFPC } from './base.mx';
export { DIRECTORIO, buscarTienda } from './directorio';
export { PROFECO } from './escalamiento.mx';
export { REGLA_DE_PAIS, plazo } from './plazo';
export {
  ADVERTENCIA_RECEPCION_SUPUESTA, analisisPorReglas, motivoNoPermitida,
  normaPorId, normasDe, normasPermitidas, normasPorId,
} from './reglas';
