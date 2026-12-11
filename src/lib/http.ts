// Plomería de las rutas: forma única de error, mantenimiento e IP.
import { ZodError } from 'zod';
import {
  ErrorReclamo, httpDeError, mensajeError,
  type CodigoError, type ProblemaCarta, type RespuestaError,
} from '@/contracts';
import { enMantenimiento } from './env';

export function respuestaError(codigo: CodigoError, problemas?: ProblemaCarta[]): Response {
  const cuerpo: RespuestaError = {
    error: { codigo, mensaje: mensajeError(codigo), ...(problemas ? { problemas } : {}) },
  };
  return Response.json(cuerpo, { status: httpDeError(codigo), headers: { 'Cache-Control': 'no-store' } });
}

export function json(datos: unknown, status = 200): Response {
  // El snapshot binario es privado del envío y del descargador PDF, no del sondeo público.
  const cuerpo = JSON.stringify(datos, (clave, valor: unknown) => clave === 'pdfBase64' ? undefined : valor);
  return new Response(cuerpo, { status, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' } });
}

export function ipDe(peticion: Request): string {
  const reenviada = peticion.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return reenviada || peticion.headers.get('x-real-ip') || 'local';
}

type Opciones = {
  /** La ruta escribe: con MAINTENANCE=1 responde 503 EN_MANTENIMIENTO. */
  escribe?: boolean;
};

/** Envuelve un manejador: convierte cualquier error en la forma acordada. */
export async function manejar(opciones: Opciones, fn: () => Promise<Response>): Promise<Response> {
  try {
    if (opciones.escribe && enMantenimiento()) return respuestaError('EN_MANTENIMIENTO');
    return await fn();
  } catch (e) {
    if (e instanceof ErrorReclamo) {
      if (httpDeError(e.codigo) >= 500) console.error(`[api] ${e.codigo}`, e.cause ?? '');
      return respuestaError(e.codigo, e.codigo === 'CARTA_NO_VALIDA' ? e.problemas : undefined);
    }
    if (e instanceof ZodError || e instanceof SyntaxError) return respuestaError('DATOS_INVALIDOS');
    console.error('[api] ERROR_INTERNO', e instanceof Error ? e.message : e);
    return respuestaError('ERROR_INTERNO');
  }
}
