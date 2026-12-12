// «Envíame mis enlaces»: textos y revisión del formato del correo (QA del 12-12, N4).
import { correoValido } from '@/components/validarInicio';

export const MENSAJE_ENVIADO = 'Si hay casos con ese correo, te llegan en unos minutos.';
export const ERROR_CORREO = 'Escribe un correo válido, por ejemplo nombre@correo.com.';

/**
 * El error del campo, o `undefined` si el texto tiene forma de correo. Revisa solo el formato, sin consultar
 * nada: no revela qué correos tienen casos. «mal escrito» no puede recibir nada, y prometerle que «te llegan
 * en unos minutos» sería falso.
 */
export function errorDeCorreo(correo: string): string | undefined {
  return correoValido(correo) ? undefined : ERROR_CORREO;
}
