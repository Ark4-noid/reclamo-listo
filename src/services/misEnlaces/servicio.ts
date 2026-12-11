// Arma las dependencias de «Envíame mis enlaces» según el entorno.
//   sin CORREO_PEPPER   → null: la ruta responde 404 y la pantalla no muestra la sección (10 R9).
//   USE_FAKES=1         → almacén en memoria propio del proceso (DOBLE TEMPORAL). El alta falsa del integrador
//                         (`crearContenedorFalso`) escribe en otro almacén interno que todavía no expone; hasta
//                         su tercera entrega, aquí solo se ve lo que se registra con `indiceCorreoMemoria()`.
//                         Al llegar, `piezas()` debe usar ese mismo almacén para alta y lectura.
//   real                → el mismo Upstash Redis de los repositorios.
// El correo sale por el servicio del contenedor (única salida de correo); no se crea otro.
import { obtenerContenedor } from '@/lib/container';
import { misEnlacesActivos, obtenerEnv, obtenerEnvReal, usaFalsos } from '@/lib/env';
import { destinosPermitidos } from '../correo';
import { crearAlmacenUpstash, type AlmacenRedis } from '../redis/almacen';
import { crearAlmacenMemoria, type AlmacenMemoria } from '../redis/almacenMemoria';
import { crearRepositorioIndiceCorreo } from '../indiceCorreo';
import type { RepositorioIndiceCorreo } from '@/contracts';
import { crearIndiceSobreMemoria, crearIndiceUpstash, type IndicePersonas } from './indice';
import { lectorCasos, lectorSuscripciones } from './lectores';
import type { DepsMisEnlaces } from './solicitar';

type Piezas = { almacen: AlmacenRedis; indice: IndicePersonas };
const global = globalThis as typeof globalThis & { __reclamoListoMisEnlaces?: Piezas };

function piezas(): Piezas {
  if (global.__reclamoListoMisEnlaces) return global.__reclamoListoMisEnlaces;
  if (usaFalsos()) {
    const almacen = crearAlmacenMemoria();
    global.__reclamoListoMisEnlaces = { almacen, indice: crearIndiceSobreMemoria(almacen) };
  } else {
    const env = obtenerEnvReal();
    const conexion = { url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN };
    global.__reclamoListoMisEnlaces = { almacen: crearAlmacenUpstash(conexion), indice: crearIndiceUpstash(conexion) };
  }
  return global.__reclamoListoMisEnlaces;
}

/** Alta del integrador sobre el almacén en memoria que lee esta ruta (USE_FAKES y pruebas). */
export function indiceCorreoMemoria(pepper: string, ahora?: () => Date): RepositorioIndiceCorreo {
  if (!usaFalsos()) throw new Error('El índice en memoria solo existe con USE_FAKES=1');
  return crearRepositorioIndiceCorreo(piezas().almacen as AlmacenMemoria, { pepper, ahora });
}

/** Solo para pruebas. */
export function reiniciarMisEnlaces(): void {
  delete global.__reclamoListoMisEnlaces;
}

/** MIS_ENLACES_LIMITE_HORA: opcional, entero positivo. */
function limitePorCorreo(): number | undefined {
  const n = Number(process.env.MIS_ENLACES_LIMITE_HORA);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** Dependencias listas, o null si la capacidad está apagada por falta de CORREO_PEPPER. */
export function dependenciasMisEnlaces(): DepsMisEnlaces | null {
  if (!misEnlacesActivos()) return null;
  const env = obtenerEnv();
  if (!env.CORREO_PEPPER) return null;
  const { almacen, indice } = piezas();
  const contenedor = obtenerContenedor();
  const urlBase = env.NEXT_PUBLIC_BASE_URL;
  const suscripciones = contenedor.suscripciones?.servicios.suscripciones;
  return {
    pepper: env.CORREO_PEPPER,
    almacen,
    indice,
    lectores: {
      caso: lectorCasos(contenedor.servicios.casos, urlBase),
      ...(suscripciones ? { suscripcion: lectorSuscripciones(suscripciones, urlBase) } : {}),
      // `plazos`: `lectorPlazos(contenedor.servicios.casos.leerPlazos, urlBase)` cuando `leerPlazos` (C0b, rama
      // v2-c0b-modulos) esté en main. Hasta entonces los miembros `plazos:` se omiten.
    },
    correo: contenedor.servicios.correo,
    permitido: destinosPermitidos(env.DEMO_INBOX, env.ALLOWED_RECIPIENTS),
    demostracion: env.EMAIL_MODE === 'demo',
    ahora: contenedor.servicios.ahora,
    limitePorCorreo: limitePorCorreo(),
  };
}
