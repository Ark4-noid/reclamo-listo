import { createHmac } from 'node:crypto';
import { AltaIndiceCorreo, type RepositorioIndiceCorreo } from '@/contracts';
import type { AlmacenRedis } from './redis/almacen';

export const normalizarCorreo = (correo: string): string => correo.replace(/\s+/g, '').toLowerCase();

/** También la usa C5 para leer el índice sin escribir el correo en una clave. */
export function huellaCorreo(correo: string, pepper: string): string {
  if (pepper.length < 32) throw new Error('CORREO_PEPPER debe tener al menos 32 caracteres');
  return createHmac('sha256', pepper).update(normalizarCorreo(correo)).digest('hex');
}

export function crearRepositorioIndiceCorreo(
  almacen: AlmacenRedis,
  opciones: { pepper?: string; ahora?: () => Date } = {},
): RepositorioIndiceCorreo {
  const pepper = opciones.pepper?.trim();
  if (!pepper) return { registrar: async () => undefined };
  if (pepper.length < 32) throw new Error('CORREO_PEPPER debe tener al menos 32 caracteres');
  const ahora = opciones.ahora ?? (() => new Date());
  return {
    async registrar(entrada) {
      const alta = AltaIndiceCorreo.parse({ ...entrada, correo: normalizarCorreo(entrada.correo) });
      const huella = huellaCorreo(alta.correo, pepper);
      // Puntaje y vencimiento en milisegundos epoch; TTL = último miembro, en un solo guion.
      await almacen.ejecutar('indexarCorreo', [`persona:${huella}`], [
        `${alta.tipo}:${alta.id}`, String(Date.parse(alta.venceEn)), String(ahora().getTime()),
      ]);
    },
  };
}
