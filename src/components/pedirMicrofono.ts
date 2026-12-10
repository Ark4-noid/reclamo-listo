// Pedir el micrófono sin dejarlo abierto si la persona ya se fue de la pantalla.

/** Lo mínimo que se necesita de un MediaStream para poder soltarlo. */
type ConPistas = { getTracks(): { stop(): void }[] };

export type ResultadoMicrofono<T> =
  | { tipo: 'listo'; microfono: T }
  | { tipo: 'negado' }
  /** La respuesta llegó cuando la solicitud ya no valía: no se graba nada. */
  | { tipo: 'cancelada' };

/**
 * El permiso puede tardar: el navegador pregunta y la persona responde cuando quiere. Si para
 * entonces la solicitud dejó de valer (el formulario se envió, la página cambió), las pistas se
 * detienen en el acto y no empieza ninguna grabación.
 */
export async function pedirMicrofono<T extends ConPistas>(
  pedir: () => Promise<T>,
  sigueVigente: () => boolean,
): Promise<ResultadoMicrofono<T>> {
  let microfono: T;
  try {
    microfono = await pedir();
  } catch {
    return sigueVigente() ? { tipo: 'negado' } : { tipo: 'cancelada' };
  }
  if (!sigueVigente()) {
    microfono.getTracks().forEach(pista => pista.stop());
    return { tipo: 'cancelada' };
  }
  return { tipo: 'listo', microfono };
}
