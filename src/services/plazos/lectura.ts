// Lectura de «Tus plazos» para la página `/plazos/:id` y para `GET /api/plazos/:id` (R2, R8).
// Pura: no escribe ni transiciona nada. Devuelve solo la proyección pública (sin correo, foto, relato ni carta).
import type { RepositorioCasos } from '@/contracts';
import { avisosPlazosActivos, plazosActivos } from '@/lib/env';
import { segundosDemoDesdeEntorno } from '@/services/tipos/plazos';
import { vistaDeAgregado, type VistaPlazos } from './vista';

const ID = /^[A-Za-z0-9_-]{21,128}$/;

/** Inexistente, vencido, id inválido o bandera apagada: null (el mismo 404 para todos). */
export async function leerVistaPlazos(
  id: string, d: { casos: Pick<RepositorioCasos, 'leerPlazos' | 'leerSinEfectos'>; ahora: Date },
): Promise<VistaPlazos | null> {
  if (!plazosActivos() || !ID.test(id)) return null;
  const agregado = await d.casos.leerPlazos(id);
  if (!agregado) return null;
  const caso = await d.casos.leerSinEfectos(id);
  return vistaDeAgregado(agregado, {
    ahora: d.ahora, casoVigente: caso !== null, avisosActivos: avisosPlazosActivos(), segundosDemo: segundosDemoDesdeEntorno(),
  });
}

/** Superficies con datos de una compra detrás de un enlace privado: ni indexar ni filtrar el enlace. */
export const CABECERAS_PRIVADAS: Readonly<Record<string, string>> = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
};

/** Agrega las cabeceras privadas a cualquier respuesta, también a las de error. */
export function conCabecerasPrivadas(respuesta: Response): Response {
  for (const [nombre, valor] of Object.entries(CABECERAS_PRIVADAS)) respuesta.headers.set(nombre, valor);
  return respuesta;
}
