// Agentes reales de «Cancela a tiempo». `crearAgentesSuscripcion` recibe los modelos, de modo que las
// pruebas le pasan modelos simulados del AI SDK.
import { canalDeRespaldo } from '@/orchestrator/suscripcion/respaldo';
import type { Modelos } from '../comun';
import { crearLectorSuscripcion } from './lector';
import type { AgentesSuscripcion, DetectiveSuscripcion } from './tipos';

export { ENCABEZADO_SUSCRIPCION, crearLectorSuscripcion, promptLectorSuscripcion } from './lector';
export type { AgentesSuscripcion, ContextoSuscripcion, DetectiveSuscripcion, LectorSuscripcion } from './tipos';

/**
 * Detective provisional (paso 3 de N1): no abre ninguna página. Consulta el directorio y devuelve su
 * entrada sin verificar, o `no_encontrado`. El paso 4 lo reemplaza por el que lee la página de ayuda.
 */
export const detectiveSoloDirectorio: DetectiveSuscripcion = async ({ servicio }, c) => {
  await c.emitir({ tipo: 'agente.paso', agente: 'detective', texto: 'Revisando nuestro directorio de servicios', herramienta: 'directorio', enlace: null });
  return canalDeRespaldo(servicio);
};

export function crearAgentesSuscripcion(modelos: Pick<Modelos, 'main'>): AgentesSuscripcion {
  return { lector: crearLectorSuscripcion(modelos.main), detective: detectiveSoloDirectorio };
}
