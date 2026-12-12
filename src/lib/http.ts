// Plomería de las rutas: forma única de error, mantenimiento e IP.
import { ZodError } from 'zod';
import {
  ErrorReclamo, httpDeError, mensajeError,
  type CodigoError, type ProblemaCarta, type RespuestaError,
} from '@/contracts';
import { enMantenimiento } from './env';
import { diagnosticoError } from '@/orchestrator/diagnosticoError';

export function respuestaError(codigo: CodigoError, problemas?: ProblemaCarta[]): Response {
  const cuerpo: RespuestaError = {
    error: { codigo, mensaje: mensajeError(codigo), ...(problemas ? { problemas } : {}) },
  };
  return json(cuerpo, httpDeError(codigo));
}

export function json(datos: unknown, status = 200): Response {
  // Transport destinations stay on the server; retain valid email shapes for existing client contracts.
  const inbox = process.env.DEMO_INBOX?.trim();
  const inboxPattern = inbox ? new RegExp(inbox.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
  const cuerpo = JSON.stringify(datos, (clave, valor: unknown) => {
    if (clave === 'pdfBase64') return undefined;
    if (clave === 'para' && typeof valor === 'string' && /^[^@\s]+@[^@\s]+$/.test(valor)) return 'buzon-de-prueba@example.invalid';
    if (typeof valor !== 'string' || !inbox || !valor.toLowerCase().includes(inbox.toLowerCase())) return valor;
    if (['correo', 'correoContacto', 'cc', 'responderA', 'email'].includes(clave)) return 'buzon-de-prueba@example.invalid';
    // Preserve text length and URL-safe characters for schemas with minimum/maximum bounds.
    return inboxPattern ? valor.replace(inboxPattern, 'x'.repeat(inbox.length)) : valor;
  });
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
      if (httpDeError(e.codigo) >= 500) console.error(`[api] ${e.codigo}`, diagnosticoError(e));
      return respuestaError(e.codigo, e.codigo === 'CARTA_NO_VALIDA' ? e.problemas : undefined);
    }
    if (e instanceof ZodError || e instanceof SyntaxError) return respuestaError('DATOS_INVALIDOS');
    console.error('[api] ERROR_INTERNO', diagnosticoError(e));
    return respuestaError('ERROR_INTERNO');
  }
}
