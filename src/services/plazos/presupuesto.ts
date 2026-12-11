// Presupuesto global de envíos (R3): los avisos de plazo comparten con las demás rutas que envían
// correo a pedido el contador `limite:envios:global:{hora}` (50 por hora). Sin presupuesto, el aviso
// queda en la agenda para la pasada siguiente y no consume un intento.
import { obtenerEnvReal, usaFalsos } from '@/lib/env';
import { crearAlmacenUpstash, type AlmacenRedis } from '@/services/redis/almacen';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { clavePresupuestoGlobal, PRESUPUESTO_GLOBAL_POR_HORA } from '@/services/misEnlaces/solicitar';

const HORA_S = 3600;

export type PresupuestoEnvios = (ahora: Date) => Promise<boolean>;

/** Reserva atómica de un envío (INCR + EXPIRE en un paso). */
export function crearPresupuestoEnvios(almacen: Pick<AlmacenRedis, 'ejecutar'>): PresupuestoEnvios {
  return async ahora =>
    Number(await almacen.ejecutar('contar', [clavePresupuestoGlobal(ahora)], [String(HORA_S)])) <= PRESUPUESTO_GLOBAL_POR_HORA;
}

declare global {
  var __reclamoListoPresupuestoAvisos: PresupuestoEnvios | undefined;
}

/** El mismo Redis que las demás rutas (y un almacén en memoria con USE_FAKES). */
export function presupuestoEnviosCompartido(): PresupuestoEnvios {
  if (!global.__reclamoListoPresupuestoAvisos) {
    let almacen: Pick<AlmacenRedis, 'ejecutar'>;
    if (usaFalsos()) almacen = crearAlmacenMemoria();
    else {
      const env = obtenerEnvReal();
      almacen = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
    }
    global.__reclamoListoPresupuestoAvisos = crearPresupuestoEnvios(almacen);
  }
  return global.__reclamoListoPresupuestoAvisos;
}
