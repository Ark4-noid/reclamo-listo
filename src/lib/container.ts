// Contenedor: decide qué implementación recibe cada ruta. Dueño: el integrador.
//   USE_FAKES=1               → orquestador y servicios falsos, en memoria (local y pruebas).
//   USE_FAKE_ORCHESTRATOR=1   → servicios reales con el orquestador falso (temporal).
//   USE_FAKE_EMAIL=1          → todo real menos el correo, que va al registro (vistas previas; nunca producción).
//   sin ninguna               → todo real.
//   SUSCRIPCIONES=1           → además arma `suscripciones` (módulo «Cancela a tiempo»). Apagada: `undefined`.
import type {
  Contenedor, ModuloSuscripciones, ObtenerContenedor, RepositorioSuscripciones, ServicioCorreo, ServicioLimites, RepositorioIndiceCorreo,
} from '@/contracts';
import {
  crearContenedorFalso, crearOrquestadorFalso, crearOrquestadorSuscripcionFalso, crearRepositorioSuscripcionesMemoria,
} from '@/fakes';
import { crearCorreoConsola } from '@/fakes/serviciosFalsos';
import { procesarCaso } from '@/orchestrator';
import { crearProcesarSuscripcion, validarSolicitud } from '@/orchestrator/suscripcion';
import { validarCartaDeCaso } from '@/orchestrator/validadores';
import { crearMensajero, crearServicios, opcionesMensajero, responderSeguimiento } from '@/services';
import { crearLimitesRedis } from '@/services/limites';
import { crearAlmacenUpstash, type AlmacenRedis } from '@/services/redis/almacen';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearMensajeroSuscripciones, crearRepositorioSuscripciones } from '@/services/suscripciones';
import { obtenerEnv, obtenerEnvReal, usaFalsos, type Env, type EnvFalso } from './env';

// En `next dev` cada ruta puede cargar su propia copia de este módulo:
// el contenedor vive en globalThis para que todas compartan la misma memoria.
const global = globalThis as typeof globalThis & { __reclamoListo?: Contenedor };

/** Prefijo de todas las claves del módulo de suscripciones, incluidos sus contadores de límites. */
export const PREFIJO_SUSCRIPCIONES = 'sus:';

/**
 * Límites PROPIOS de suscripciones: otra instancia, con prefijo `sus:` y tope diario SUBS_DAILY_LIMIT.
 * Agotarlos no impide crear un reclamo, y al revés. No se edita `limites.ts`: la opción `prefijo` ya existe.
 */
export function crearLimitesSuscripciones(almacen: AlmacenRedis, o: { limiteDiario: number; ahora?: () => Date }): ServicioLimites {
  return crearLimitesRedis(almacen, { prefijo: PREFIJO_SUSCRIPCIONES, limiteDiario: o.limiteDiario, ahora: o.ahora });
}

type PiezasSuscripciones = {
  indiceCorreo?: RepositorioIndiceCorreo;
  repositorio: RepositorioSuscripciones;
  limites: ServicioLimites;
  /** El mismo servicio de correo de reclamos: única salida de correo. */
  correo: ServicioCorreo;
  ahora: () => Date;
  orquestadorFalso: boolean;
  pausaMs?: () => number;
};

function armarSuscripciones(env: Env | EnvFalso, p: PiezasSuscripciones): ModuloSuscripciones {
  const lista = new Set([env.DEMO_INBOX, ...env.ALLOWED_RECIPIENTS].map(c => c.trim().toLowerCase()));
  const puedeRecibirAviso = (correo: string) => lista.has(correo.trim().toLowerCase());
  return {
    servicios: { suscripciones: p.repositorio, correo: p.correo, limites: p.limites, ahora: p.ahora, indiceCorreo: p.indiceCorreo },
    procesar: p.orquestadorFalso
      ? crearOrquestadorSuscripcionFalso({ pausaMs: p.pausaMs, puedeRecibirAviso })
      : crearProcesarSuscripcion({ puedeRecibirAviso }),
    // Defensa final antes de enviar: la solicitud se valida de nuevo y, si no pasa, `decidir` responde 422.
    ...crearMensajeroSuscripciones({
      buzonDemo: env.DEMO_INBOX,
      permitidos: env.ALLOWED_RECIPIENTS,
      urlBase: env.NEXT_PUBLIC_BASE_URL,
      validar: validarSolicitud,
    }),
  };
}

function crear(): Contenedor {
  if (usaFalsos()) {
    const env = obtenerEnv();
    const rapido = process.env.NODE_ENV === 'test';
    const pausaMs = rapido ? () => 2 : undefined;
    const falso = crearContenedorFalso({
      buzonDemo: env.DEMO_INBOX,
      permitidos: env.ALLOWED_RECIPIENTS,
      segundosSeguimiento: env.FOLLOWUP_SECONDS,
      urlBase: env.NEXT_PUBLIC_BASE_URL,
      pausaMs,
      correoSilencioso: rapido,
      correoPepper: env.CORREO_PEPPER,
    });
    if (!env.SUSCRIPCIONES) return falso;
    const ahora = falso.servicios.ahora;
    return {
      ...falso,
      suscripciones: armarSuscripciones(env, {
        indiceCorreo: falso.servicios.indiceCorreo,
        repositorio: crearRepositorioSuscripcionesMemoria({ ahora }),
        limites: crearLimitesSuscripciones(crearAlmacenMemoria(ahora), { limiteDiario: env.SUBS_DAILY_LIMIT, ahora }),
        correo: falso.servicios.correo,
        ahora,
        orquestadorFalso: true,
        pausaMs,
      }),
    };
  }
  const env = obtenerEnvReal();
  const servicios = crearServicios(env);
  if (env.USE_FAKE_EMAIL) {
    servicios.correo = crearCorreoConsola({ buzonDemo: env.DEMO_INBOX, permitidos: env.ALLOWED_RECIPIENTS });
  }
  const contenedor: Contenedor = {
    servicios,
    procesarCaso: env.USE_FAKE_ORCHESTRATOR ? crearOrquestadorFalso() : procesarCaso,
    // Defensa final antes de enviar: la carta se valida de nuevo y, si no pasa, la aprobación responde 422.
    aprobarYEnviar: crearMensajero({ ...opcionesMensajero(env), validar: validarCartaDeCaso }).aprobarYEnviar,
    responderSeguimiento,
  };
  if (!env.SUSCRIPCIONES) return contenedor;
  // Mismo Redis que reclamos (cliente REST, sin estado), con claves y contadores bajo `sus:`.
  const almacen = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
  return {
    ...contenedor,
    suscripciones: armarSuscripciones(env, {
      indiceCorreo: servicios.indiceCorreo,
      repositorio: crearRepositorioSuscripciones(almacen, { ahora: servicios.ahora }),
      limites: crearLimitesSuscripciones(almacen, { limiteDiario: env.SUBS_DAILY_LIMIT, ahora: servicios.ahora }),
      correo: servicios.correo,
      ahora: servicios.ahora,
      orquestadorFalso: env.USE_FAKE_ORCHESTRATOR,
    }),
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
