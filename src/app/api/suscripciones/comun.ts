// Plomería común de las rutas de «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 9).
import { ErrorReclamo, type ModuloSuscripciones } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { enMantenimiento } from '@/lib/env';
import { manejar, respuestaError } from '@/lib/http';

export type Parametros = { params: Promise<{ id: string }> };

/**
 * Envuelve una ruta del módulo. Con SUSCRIPCIONES apagada el contenedor no arma el módulo y la ruta
 * responde 404, antes que cualquier otra cosa. Con MAINTENANCE=1, las que escriben responden 503.
 */
export function conModulo(
  opciones: { escribe?: boolean },
  fn: (modulo: ModuloSuscripciones) => Promise<Response>,
): Promise<Response> {
  return manejar({}, async () => {
    const modulo = obtenerContenedor().suscripciones;
    if (!modulo) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    if (opciones.escribe && enMantenimiento()) return respuestaError('EN_MANTENIMIENTO');
    return fn(modulo);
  });
}

/** `asegurarAviso` corre después de responder: no debe tumbar la función si falla. */
export async function asegurarSinLanzar(modulo: ModuloSuscripciones, id: string): Promise<void> {
  try {
    await modulo.asegurarAviso(id, modulo.servicios);
  } catch (e) {
    console.error('[suscripciones] no se pudo asegurar el aviso', e instanceof Error ? e.message : e);
  }
}
