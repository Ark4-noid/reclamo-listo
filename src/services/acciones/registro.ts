// Registro `accion:{jti}` de R1 (docs/spec/v2/10-cambios-de-revision.md): un candado y la memoria del resultado.
// No es la fuente de verdad: el dominio lo es. Nunca se responde éxito leyendo solo un registro `pendiente`.
//
//   accion:{jti}                      RegistroAccion (JSON)          vence con el token
//   accion:{jti}:toma:{desde}         marca de quien tomó una reserva abandonada, 60 s
//
// Sin guiones nuevos: `SET NX` para reservar y, para tomar una reserva abandonada, un `SET NX` sobre una marca
// que lleva el `desde` de la reserva vieja. Dos peticiones que ven la misma reserva abandonada compiten por la
// misma marca y gana una sola.
import { RegistroAccion } from '@/contracts';
import type { AlmacenRedis } from '@/services/redis/almacen';

/** Una reserva `pendiente` más vieja que esto se considera abandonada (el proceso murió). */
export const RESERVA_ABANDONADA_MS = 30_000;
const VIDA_MARCA_TOMA_MS = 60_000;
/** Un registro nunca vence antes de 1 s: Redis rechaza `PX 0`. */
const VIDA_MINIMA_MS = 1_000;

export type RegistroPendiente = Extract<RegistroAccion, { estado: 'pendiente' }>;
export type RegistroHecho = Extract<RegistroAccion, { estado: 'hecho' }>;

export interface RegistroAcciones {
  /** Lectura pura. Un valor corrupto se trata como ausente. */
  leer(jti: string): Promise<RegistroAccion | null>;
  /** `SET NX`. `venceEnMs`: epoch ms, el vencimiento del token. Devuelve false si ya existía. */
  reservar(jti: string, registro: RegistroPendiente, venceEnMs: number): Promise<boolean>;
  /** Toma una reserva abandonada. Gana una sola petición por cada reserva vieja (`anterior.desde`). */
  tomarAbandonada(jti: string, anterior: RegistroPendiente, nuevo: RegistroPendiente, venceEnMs: number): Promise<boolean>;
  /** Solo cuando el dominio confirmó el efecto. */
  marcarHecho(jti: string, registro: RegistroHecho, venceEnMs: number): Promise<void>;
}

const clave = (jti: string) => `accion:${jti}`;

export function crearRegistroAcciones(almacen: AlmacenRedis, ahora: () => Date): RegistroAcciones {
  const vida = (venceEnMs: number) => Math.max(VIDA_MINIMA_MS, Math.floor(venceEnMs - ahora().getTime()));

  return {
    async leer(jti) {
      const crudo = await almacen.get(clave(jti));
      if (crudo === null) return null;
      try {
        const leido = RegistroAccion.safeParse(JSON.parse(crudo));
        return leido.success ? leido.data : null;
      } catch {
        return null;
      }
    },

    reservar(jti, registro, venceEnMs) {
      return almacen.set(clave(jti), JSON.stringify(RegistroAccion.parse(registro)), { nx: true, px: vida(venceEnMs) });
    },

    async tomarAbandonada(jti, anterior, nuevo, venceEnMs) {
      const marca = `${clave(jti)}:toma:${anterior.desde}`;
      if (!await almacen.set(marca, '1', { nx: true, px: VIDA_MARCA_TOMA_MS })) return false;
      await almacen.set(clave(jti), JSON.stringify(RegistroAccion.parse(nuevo)), { px: vida(venceEnMs) });
      return true;
    },

    async marcarHecho(jti, registro, venceEnMs) {
      await almacen.set(clave(jti), JSON.stringify(RegistroAccion.parse(registro)), { px: vida(venceEnMs) });
    },
  };
}
