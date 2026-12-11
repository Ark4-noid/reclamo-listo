// Entrada del paquete N1 de «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 2 a 5).
//
// El contenedor (src/lib/container.ts) importa de aquí exactamente estos dos nombres, con estas firmas:
//   - crearProcesarSuscripcion(opciones) → ProcesarSuscripcion
//   - validarSolicitud: ValidarSolicitud
import type { AgentesSuscripcion } from '@/agents/suscripcion/tipos';
import type { ProcesarSuscripcion } from '@/contracts';
import { crearOrquestadorSuscripcion, type OpcionesOrquestadorSuscripcion } from './orquestador';

export type OpcionesProcesarSuscripcion = {
  /**
   * ¿El correo de la persona puede recibir el aviso (DEMO_INBOX ∪ ALLOWED_RECIPIENTS)?
   * Si no puede, el cierre guarda `aviso.correo = null`. Lo arma el contenedor.
   */
  puedeRecibirAviso: (correo: string) => boolean;
  /** Agentes ya armados. Sin ellos se usan los reales. Se piden dentro de la corrida, no al arrancar. */
  agentes?: () => AgentesSuscripcion;
} & Pick<OpcionesOrquestadorSuscripcion, 'totalMs' | 'registrar'>;

/**
 * Los agentes reales (Lector y Detective) llegan en los pasos 3 y 4 de N1. Mientras tanto, una corrida
 * real cierra en `ERROR_INTERNO`; con USE_FAKES=1 o USE_FAKE_ORCHESTRATOR=1 se usa el orquestador falso.
 */
function agentesReales(): AgentesSuscripcion {
  throw new Error('Los agentes de suscripciones todavía no existen (pasos 3 y 4 de N1). Usa USE_FAKES=1 o USE_FAKE_ORCHESTRATOR=1.');
}

/** Orquestador real de suscripciones. El contenedor lo llama al arrancar: aquí no se crea ningún modelo. */
export function crearProcesarSuscripcion(opciones: OpcionesProcesarSuscripcion): ProcesarSuscripcion {
  return crearOrquestadorSuscripcion(opciones.agentes ?? agentesReales, opciones);
}

// Validadores reales de la solicitud. El contenedor se los pasa a `decidir`.
export { validarSolicitud } from './validadores';
