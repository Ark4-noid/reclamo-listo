// Presupuestos propios de los avisos de plazo (R3). Son contadores separados: ni la ruta pública
// `POST /api/casos/:id/avisos` ni «Envíame mis enlaces» pueden agotar el cupo de la tarea diaria.
// - cron: envíos por hora de la tarea diaria (además de su tope por pasada).
// - ruta: altas de destinatario por hora en total (además de los 5 por IP de `limites`).
// Sin cupo, la tarea deja el aviso en la agenda sin gastar intentos y la ruta responde 429.
import { obtenerEnvReal, usaFalsos } from '@/lib/env';
import { crearAlmacenUpstash, type AlmacenRedis } from '@/services/redis/almacen';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';

const HORA_S = 3600;
export const PRESUPUESTO_CRON_POR_HORA = 50;
export const PRESUPUESTO_RUTA_POR_HORA = 50;

export type Presupuesto = (ahora: Date) => Promise<boolean>;
type Almacen = Pick<AlmacenRedis, 'ejecutar'>;

/** Reserva atómica de una unidad (INCR + EXPIRE en un paso) del contador `{prefijo}:{hora}`. */
export function crearPresupuesto(almacen: Almacen, prefijo: string, tope: number): Presupuesto {
  return async ahora =>
    Number(await almacen.ejecutar('contar', [`${prefijo}:${ahora.toISOString().slice(0, 13)}`], [String(HORA_S)])) <= tope;
}

export const presupuestoCron = (almacen: Almacen): Presupuesto =>
  crearPresupuesto(almacen, 'limite:envios:avisos-cron', PRESUPUESTO_CRON_POR_HORA);
export const presupuestoRuta = (almacen: Almacen): Presupuesto =>
  crearPresupuesto(almacen, 'limite:avisos:ruta', PRESUPUESTO_RUTA_POR_HORA);

declare global {
  var __reclamoListoAlmacenAvisos: Almacen | undefined;
}

/** El Redis de la aplicación (y un almacén en memoria con USE_FAKES). */
function almacen(): Almacen {
  if (!global.__reclamoListoAlmacenAvisos) {
    if (usaFalsos()) global.__reclamoListoAlmacenAvisos = crearAlmacenMemoria();
    else {
      const env = obtenerEnvReal();
      global.__reclamoListoAlmacenAvisos = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
    }
  }
  return global.__reclamoListoAlmacenAvisos;
}

export const presupuestoCronCompartido = (): Presupuesto => presupuestoCron(almacen());
export const presupuestoRutaCompartido = (): Presupuesto => presupuestoRuta(almacen());
