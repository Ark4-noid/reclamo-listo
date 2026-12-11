// R1/R9: tokens firmados sin acceso al almacén. Las decisiones y la idempotencia son de C6.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { CargaAccion, ErrorReclamo, type InspeccionAccion } from '@/contracts';
import { ErrorDeEntorno } from './env';

export const MAX_LARGO_TOKEN_ACCION = 299;
export const MAX_VIDA_ACCION_SEGUNDOS = 60 * 24 * 60 * 60;

function clave(secreto: string): string {
  if (typeof secreto !== 'string' || secreto.trim().length < 32) throw new ErrorDeEntorno(['ACTION_TOKEN_SECRET']);
  return secreto.trim();
}

export function firmarAccion(carga: CargaAccion, secreto: string, ahora: Date = new Date()): string {
  const llave = clave(secreto);
  const validada = CargaAccion.safeParse(carga);
  if (!validada.success) throw new ErrorReclamo('TOKEN_INVALIDO');
  if (!Number.isFinite(ahora.getTime()) || validada.data.exp > Math.floor(ahora.getTime() / 1000) + MAX_VIDA_ACCION_SEGUNDOS) throw new ErrorReclamo('TOKEN_INVALIDO');
  const contenido = Buffer.from(JSON.stringify(validada.data), 'utf8').toString('base64url');
  const firma = createHmac('sha256', llave).update(contenido).digest('base64url');
  const token = `${contenido}.${firma}`;
  if (token.length > MAX_LARGO_TOKEN_ACCION) throw new ErrorReclamo('TOKEN_INVALIDO');
  return token;
}

export function crearTokenAccion(datos: Pick<CargaAccion, 't' | 'id' | 'a' | 'exp'>, secreto: string, ahora: Date = new Date()): string {
  return firmarAccion({ ...datos, v: 1, jti: randomBytes(16).toString('base64url') }, secreto, ahora);
}

/** Para la página: solo una firma válida permite conocer el id de un enlace vencido. Sin efectos. */
export function inspeccionarAccion(token: string, secreto: string, ahora: Date = new Date()): InspeccionAccion {
  const llave = clave(secreto);
  if (typeof token !== 'string' || token.length > MAX_LARGO_TOKEN_ACCION) return { estado: 'invalido' };
  const partes = token.split('.');
  if (partes.length !== 2) return { estado: 'invalido' };
  const [contenido, firma] = partes;
  if (!contenido || !firma || !/^[A-Za-z0-9_-]+$/.test(contenido) || !/^[A-Za-z0-9_-]{43}$/.test(firma)) return { estado: 'invalido' };
  const firmaRecibida = Buffer.from(firma, 'base64url');
  if (firmaRecibida.length !== 32 || firmaRecibida.toString('base64url') !== firma) return { estado: 'invalido' };
  const firmaEsperada = createHmac('sha256', llave).update(contenido).digest();
  if (!timingSafeEqual(firmaEsperada, firmaRecibida)) return { estado: 'invalido' };
  try {
    const bytes = Buffer.from(contenido, 'base64url');
    if (bytes.toString('base64url') !== contenido) return { estado: 'invalido' };
    const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    const carga = CargaAccion.safeParse(json);
    if (!carga.success || !Number.isFinite(ahora.getTime())) return { estado: 'invalido' };
    return { estado: carga.data.exp <= Math.floor(ahora.getTime() / 1000) ? 'vencido' : 'valido', carga: carga.data };
  } catch {
    return { estado: 'invalido' };
  }
}

/** Para el POST: un token vencido o inválido nunca devuelve una carga utilizable. */
export function verificarAccion(token: string, secreto: string, ahora: Date = new Date()): CargaAccion {
  const resultado = inspeccionarAccion(token, secreto, ahora);
  if (resultado.estado !== 'valido') throw new ErrorReclamo(resultado.estado === 'vencido' ? 'TOKEN_VENCIDO' : 'TOKEN_INVALIDO');
  return resultado.carga;
}
