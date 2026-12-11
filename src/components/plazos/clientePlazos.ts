// Llamadas de «Tus plazos». `/api/casos/:id/datos` es la ruta de completar datos (R17, corte C2a).
import type { RespuestasDatos } from '@/contracts';
import type { VistaPlazos } from '@/services/plazos/vista';
import { pedir } from '../clienteApi';

export type { VistaPlazos } from '@/services/plazos/vista';

export function leerPlazosGuardados(id: string, signal?: AbortSignal): Promise<VistaPlazos> {
  return pedir<VistaPlazos>(`/api/plazos/${encodeURIComponent(id)}`, { signal });
}

export function guardarCorreoAvisos(id: string, correo: string): Promise<VistaPlazos> {
  return pedir<VistaPlazos>(`/api/casos/${encodeURIComponent(id)}/avisos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ correo }),
  });
}

/** Completa datos y vuelve a correr el módulo (fecha de entrega, canal de compra o «Arrepentirme»). */
export function completarDatosPlazos(id: string, respuestas: RespuestasDatos, versionEsperada: number): Promise<unknown> {
  return pedir<unknown>(`/api/casos/${encodeURIComponent(id)}/datos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ respuestas, versionEsperada }),
  });
}

/** «Hacer el reclamo» desde los plazos (R8): la entrada única con tienda y producto, y una foto nueva. */
export function urlReclamoNuevo(tienda: string | null, producto: string | null): string {
  const q = new URLSearchParams({ fotoNueva: '1' });
  if (tienda) q.set('tienda', tienda);
  if (producto) q.set('producto', producto);
  return `/?${q.toString()}`;
}
