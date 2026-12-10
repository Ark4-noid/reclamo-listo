// Contenedor: decide qué implementación recibe cada ruta. Dueño: el integrador.
//   USE_FAKES=1               → orquestador y servicios falsos, en memoria (local y pruebas).
//   USE_FAKE_ORCHESTRATOR=1   → servicios reales con el orquestador falso (temporal).
//   sin ninguna               → todo real.
import type { Contenedor, ObtenerContenedor } from '@/contracts';
import { crearContenedorFalso, crearOrquestadorFalso } from '@/fakes';
import { procesarCaso } from '@/orchestrator';
import { validarCartaDeCaso } from '@/orchestrator/validadores';
import { crearMensajero, crearServicios, opcionesMensajero, responderSeguimiento } from '@/services';
import { obtenerEnv, obtenerEnvReal, usaFalsos } from './env';

// En `next dev` cada ruta puede cargar su propia copia de este módulo:
// el contenedor vive en globalThis para que todas compartan la misma memoria.
const global = globalThis as typeof globalThis & { __reclamoListo?: Contenedor };

function crear(): Contenedor {
  if (usaFalsos()) {
    const env = obtenerEnv();
    const rapido = process.env.NODE_ENV === 'test';
    return crearContenedorFalso({
      buzonDemo: env.DEMO_INBOX,
      permitidos: env.ALLOWED_RECIPIENTS,
      segundosSeguimiento: env.FOLLOWUP_SECONDS,
      urlBase: env.NEXT_PUBLIC_BASE_URL,
      pausaMs: rapido ? () => 2 : undefined,
      correoSilencioso: rapido,
    });
  }
  const env = obtenerEnvReal();
  return {
    servicios: crearServicios(env),
    procesarCaso: env.USE_FAKE_ORCHESTRATOR ? crearOrquestadorFalso() : procesarCaso,
    // Defensa final antes de enviar: la carta se valida de nuevo y, si no pasa, la aprobación responde 422.
    aprobarYEnviar: crearMensajero({ ...opcionesMensajero(env), validar: validarCartaDeCaso }).aprobarYEnviar,
    responderSeguimiento,
  };
}

export const obtenerContenedor: ObtenerContenedor = () => {
  global.__reclamoListo ??= crear();
  return global.__reclamoListo;
};

/** Solo para pruebas: descarta el contenedor y su memoria. */
export function reiniciarContenedor(): void {
  delete global.__reclamoListo;
}
