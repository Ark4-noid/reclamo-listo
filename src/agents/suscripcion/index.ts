// Agentes reales de «Cancela a tiempo». `crearAgentesSuscripcion` recibe los modelos, de modo que las
// pruebas le pasan modelos simulados del AI SDK.
import type { Modelos } from '../comun';
import { crearDetectiveSuscripcion, type OpcionesDetectiveSuscripcion } from './detective';
import { crearLectorSuscripcion } from './lector';
import type { AgentesSuscripcion } from './tipos';

export {
  CanalDelModeloSuscripcion, crearDetectiveSuscripcion, enlacesDe, promptDetectiveSuscripcion, verificarCanalCancelacion,
  type OpcionesDetectiveSuscripcion,
} from './detective';
export { ENCABEZADO_SUSCRIPCION, crearLectorSuscripcion, promptLectorSuscripcion } from './lector';
export type { AgentesSuscripcion, ContextoSuscripcion, DetectiveSuscripcion, LectorSuscripcion } from './tipos';

export function crearAgentesSuscripcion(modelos: Pick<Modelos, 'main'>, opciones: { detective?: OpcionesDetectiveSuscripcion } = {}): AgentesSuscripcion {
  return { lector: crearLectorSuscripcion(modelos.main), detective: crearDetectiveSuscripcion(modelos.main, opciones.detective) };
}
