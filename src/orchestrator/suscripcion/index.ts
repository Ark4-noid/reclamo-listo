// ARRANQUE (paquete N0). El paquete N1 reemplaza el cuerpo de este archivo con el orquestador real
// (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 2 a 5).
//
// El contenedor (src/lib/container.ts) importa de aquí exactamente estos dos nombres, con estas firmas.
// N1 debe conservarlos para no tener que tocar el contenedor:
//   - crearProcesarSuscripcion(opciones) → ProcesarSuscripcion
//   - validarSolicitud: ValidarSolicitud
import type { ProcesarSuscripcion, ValidarSolicitud } from '@/contracts';

export type OpcionesProcesarSuscripcion = {
  /**
   * ¿El correo de la persona puede recibir el aviso (DEMO_INBOX ∪ ALLOWED_RECIPIENTS)?
   * Si no puede, el cierre guarda `aviso.correo = null`. Lo arma el contenedor.
   */
  puedeRecibirAviso: (correo: string) => boolean;
};

/** Orquestador real de suscripciones. Pendiente del paquete N1. */
export function crearProcesarSuscripcion(opciones: OpcionesProcesarSuscripcion): ProcesarSuscripcion {
  void opciones;
  return async () => {
    throw new Error('procesarSuscripcion todavía no existe (paquete N1). Usa USE_FAKES=1 o USE_FAKE_ORCHESTRATOR=1.');
  };
}

/**
 * Validadores de la solicitud. Pendiente del paquete N1: mientras tanto no encuentra problemas,
 * porque la única solicitud que existe es la del orquestador falso.
 */
export const validarSolicitud: ValidarSolicitud = () => [];
