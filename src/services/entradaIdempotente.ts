import { createHash } from 'node:crypto';
import { ErrorReclamo } from '@/contracts';

/** La ruta deriva esta clave del id aleatorio de la entrada; nunca se usa como id del destino. */
export function huellaEntrada(clave: string): string {
  if (!/^[A-Za-z0-9:_-]{21,200}$/.test(clave)) throw new ErrorReclamo('DATOS_INVALIDOS');
  return createHash('sha256').update(clave).digest('hex');
}
