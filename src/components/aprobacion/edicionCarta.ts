/**
 * «Editar la carta» queda apagada en producción: PUT /api/casos/:id/carta aún no está en main.
 * Solo las pruebas e2e de edición la encienden, de forma explícita, con esta clave del navegador.
 * Cuando la ruta llegue a main, PantallaCaso pasa `edicionCarta` en true y esta función se borra.
 */
export const CLAVE_PRUEBA_EDICION = 'reclamo-listo:prueba-edicion-carta';

export function edicionCartaEnPrueba(): boolean {
  // En un build de producción nunca se enciende, aunque alguien escriba la clave en su navegador.
  if (process.env.NODE_ENV === 'production') return false;
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(CLAVE_PRUEBA_EDICION) === '1';
  } catch {
    return false;
  }
}
