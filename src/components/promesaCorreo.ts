// Lo que la pantalla dice sobre los correos a la persona, según lo que de verdad pasó al enviar (QA del 12-12, B2).
// En modo demostración la persona recibe copia y recordatorio por correo solo si su correo está en la lista de
// destinatarios permitidos. El mensajero deja el resultado en el caso (`envio.copiaALaPersona` y
// `seguimiento.aviso`), y aquí solo se lee: antes de enviar, el navegador no sabe si el correo está en la lista.
import type { Envio, Seguimiento } from '@/contracts';

/** El recordatorio por correo quedó programado. `null` (fuera de la lista) o `fallo` significan que no llegará. */
export function recordatorioPorCorreo(seguimiento: Pick<Seguimiento, 'aviso'>): boolean {
  return seguimiento.aviso?.estado === 'hecho';
}

/** Hito pendiente de la línea de tiempo de «enviado». Sin correo, el recordatorio es el de «Mis casos». */
export function textoRecordatorio(seguimiento: Pick<Seguimiento, 'aviso'>): string {
  return recordatorioPorCorreo(seguimiento)
    ? 'Te recordamos revisar si te respondieron. Respondes desde el correo.'
    : 'Revisa si te respondieron. El recordatorio queda en «Mis casos»: en esta demostración no llega a tu correo.';
}

/** Si la copia de la carta salió hacia la persona. Nunca promete una copia que no se envió. */
export function textoCopia(envio: Pick<Envio, 'copiaALaPersona'>, correo: string): string {
  return envio.copiaALaPersona
    ? `Te mandamos una copia a ${correo}.`
    : 'En esta demostración no te mandamos copia por correo. Tu carta queda en «Mis casos» y en el PDF.';
}
