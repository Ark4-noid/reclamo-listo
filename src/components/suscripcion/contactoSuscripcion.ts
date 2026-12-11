// R7 · El paso de contacto de una suscripción `preparada` (docs/spec/v2/10-cambios-de-revision.md).
// Sin React: valida, llama a `POST /api/suscripciones/:id/contacto` y deja el registro en el motor.
import type { ContactoSuscripcionPeticion, ContactoSuscripcionRespuesta } from '@/contracts';
import { ErrorApi } from '../clienteApi';
import { SIN_CONEXION } from '../textos';
import { correoValido } from '../validarInicio';
import type { MotorSuscripcion } from './motorSuscripcion';

export type ErroresContacto = { nombre?: string; correo?: string };

export const TEXTO_CONTACTO_DISTINTO = 'Esta suscripción ya avisa a otra persona. Volvimos a leerla.';

/** Errores de cada campo, con el texto que se muestra bajo él. Vacío: se puede enviar. */
export function validarContacto({ nombre, correo }: ContactoSuscripcionPeticion): ErroresContacto {
  const errores: ErroresContacto = {};
  const n = nombre.trim();
  if (n.length < 2) errores.nombre = 'Escribe tu nombre.';
  else if (n.length > 80) errores.nombre = 'Usa 80 letras como máximo.';
  if (correo.trim() === '') errores.correo = 'Escribe tu correo.';
  else if (!correoValido(correo)) errores.correo = 'Revisa el correo: le falta algo.';
  return errores;
}

export const sinErrores = (e: ErroresContacto): boolean => e.nombre === undefined && e.correo === undefined;

export type ResultadoContacto = { ok: true } | { ok: false; mensaje: string };

/**
 * Envía el contacto. Si sale bien, el motor muestra el registro devuelto y vuelve a leer para armar
 * el despertar del aviso con la hora del servidor. Un `409` (otro contacto ya registrado) también
 * hace leer: la pantalla muestra lo que de verdad quedó guardado.
 */
export async function enviarContactoSuscripcion(
  id: string,
  contacto: ContactoSuscripcionPeticion,
  motor: Pick<MotorSuscripcion, 'aplicar' | 'leer'>,
  enviar: (id: string, contacto: ContactoSuscripcionPeticion) => Promise<ContactoSuscripcionRespuesta>,
): Promise<ResultadoContacto> {
  const limpio = { nombre: contacto.nombre.trim(), correo: contacto.correo.trim() };
  try {
    const { suscripcion } = await enviar(id, limpio);
    motor.aplicar(suscripcion);
    void motor.leer();
    return { ok: true };
  } catch (e) {
    if (e instanceof ErrorApi && e.http === 409) {
      void motor.leer();
      return { ok: false, mensaje: TEXTO_CONTACTO_DISTINTO };
    }
    return { ok: false, mensaje: e instanceof ErrorApi ? e.message : SIN_CONEXION };
  }
}
