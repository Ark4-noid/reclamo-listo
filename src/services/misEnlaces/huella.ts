// Huella del correo para el índice de «Envíame mis enlaces» (docs/spec/v2/04-mis-casos.md §2 y 10 R4).
// La normalización y el HMAC son los del alta del integrador (`@/services/indiceCorreo`): leer y escribir
// deben producir exactamente la misma huella. El correo nunca queda escrito en una clave.
import { z } from 'zod';
import { huellaCorreo, normalizarCorreo } from '../indiceCorreo';

export { huellaCorreo, normalizarCorreo };

const CorreoValido = z.email().max(254);

/** El correo normalizado si tiene forma de correo; si no, null (la ruta responde igual en ambos casos). */
export function correoValido(correo: unknown): string | null {
  if (typeof correo !== 'string') return null;
  const normal = normalizarCorreo(correo);
  return CorreoValido.safeParse(normal).success ? normal : null;
}

/** Clave del índice por persona: `persona:{huella}`, la misma que escribe el alta. */
export function claveIndice(huella: string): string {
  return `persona:${huella}`;
}
