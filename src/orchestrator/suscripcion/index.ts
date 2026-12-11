// Entrada del paquete N1 de «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 2 a 5).
//
// El contenedor (src/lib/container.ts) importa de aquí exactamente estos dos nombres, con estas firmas:
//   - crearProcesarSuscripcion(opciones) → ProcesarSuscripcion
//   - validarSolicitud: ValidarSolicitud
import { modelosDeEntorno } from '@/agents';
import { crearAgentesSuscripcion, type AgentesSuscripcion } from '@/agents/suscripcion';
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

// Se arman en la primera corrida, no al importar ni al armar el contenedor: así el entorno ya está cargado
// y una clave que falta cierra la corrida en error en vez de tumbar el arranque.
let reales: AgentesSuscripcion | null = null;
const agentesReales = (): AgentesSuscripcion => (reales ??= crearAgentesSuscripcion(modelosDeEntorno()));

/** Orquestador real de suscripciones. El contenedor lo llama al arrancar: aquí no se crea ningún modelo. */
export function crearProcesarSuscripcion(opciones: OpcionesProcesarSuscripcion): ProcesarSuscripcion {
  return crearOrquestadorSuscripcion(opciones.agentes ?? agentesReales, opciones);
}

// Validadores reales de la solicitud. El contenedor se los pasa a `decidir`.
export { validarSolicitud } from './validadores';
