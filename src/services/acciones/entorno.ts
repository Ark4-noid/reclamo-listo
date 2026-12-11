// Composición de las acciones de correo en tiempo de ejecución.
// El contenedor (del integrador) no expone un almacén para `accion:{jti}`: este módulo arma el suyo sin editarlo.
//   USE_FAKES=1 → almacén en memoria, con el reloj del contenedor falso (las pruebas adelantan ese reloj).
//   sin falsos  → el mismo Redis de reclamos por su cliente REST, que no guarda estado.
// R9: sin ACTION_TOKEN_SECRET (o con menos de 32 caracteres) la capacidad está apagada y aquí no se llega.
import { obtenerContenedor } from '@/lib/container';
import { accionesCorreoActivas, obtenerEnvReal, usaFalsos } from '@/lib/env';
import { crearAlmacenUpstash, type AlmacenRedis } from '@/services/redis/almacen';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import type { DepsConfirmar } from './confirmar';
import { crearPuertoDominio } from './dominio';
import { crearRegistroAcciones } from './registro';

const global = globalThis as typeof globalThis & { __reclamoListoAcciones?: AlmacenRedis };

/** El secreto de los tokens, o null si la capacidad está apagada (R9). Nunca se escribe en el registro. */
export function secretoAcciones(fuente: Record<string, string | undefined> = process.env): string | null {
  return accionesCorreoActivas(fuente) ? fuente.ACTION_TOKEN_SECRET!.trim() : null;
}

export function almacenAcciones(): AlmacenRedis {
  if (!global.__reclamoListoAcciones) {
    if (usaFalsos()) {
      global.__reclamoListoAcciones = crearAlmacenMemoria(() => obtenerContenedor().servicios.ahora());
    } else {
      const env = obtenerEnvReal();
      global.__reclamoListoAcciones = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
    }
  }
  return global.__reclamoListoAcciones;
}

/** Todo lo que necesitan la página y la ruta. */
export function depsAcciones(): DepsConfirmar {
  const contenedor = obtenerContenedor();
  const ahora = () => contenedor.servicios.ahora();
  return { registro: crearRegistroAcciones(almacenAcciones(), ahora), dominio: crearPuertoDominio(contenedor), ahora };
}

/** Solo para pruebas: descarta el almacén en memoria. */
export function reiniciarAcciones(): void {
  delete global.__reclamoListoAcciones;
}
