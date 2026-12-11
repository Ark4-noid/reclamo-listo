import { isIP } from 'node:net';
import {
  ErrorReclamo, MAX_BYTES_CUERPO, mensajeError,
  type CodigoError,
} from '@/contracts';
import { entradaUnicaActiva } from '@/lib/env';
import { json, manejar } from '@/lib/http';

/** Vercel replaces this header at its edge. Outside Vercel no request header is trusted. */
export function ipDePlataforma(peticion: Request): string {
  if (process.env.VERCEL !== '1') return 'local';
  const ip = peticion.headers.get('x-vercel-forwarded-for')?.trim() ?? '';
  return isIP(ip) ? ip : 'desconocida';
}

export function errorEntrada(codigo: CodigoError, status: number, mensaje = mensajeError(codigo)): Response {
  return json({ error: { codigo, mensaje } }, status);
}

export function manejarEntrada(fn: () => Promise<Response>): Promise<Response> {
  // Check before parsing bodies or constructing services (including maintenance mode).
  if (!entradaUnicaActiva()) return Promise.resolve(errorEntrada('CASO_NO_EXISTE', 404));
  return manejar({ escribe: true }, fn);
}

/** Enforce the actual byte count too: Content-Length is supplied by the caller. */
export async function leerCuerpoAcotado(peticion: Request, maximo = MAX_BYTES_CUERPO): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(peticion.headers.get('content-length') ?? 0) > maximo) throw new ErrorReclamo('ARCHIVO_GRANDE');
  const lector = peticion.body?.getReader();
  if (!lector) throw new ErrorReclamo('DATOS_INVALIDOS');
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximo) {
        await lector.cancel().catch(() => undefined);
        throw new ErrorReclamo('ARCHIVO_GRANDE');
      }
      partes.push(value);
    }
  } finally {
    lector.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength; }
  return bytes;
}

export async function leerFormulario(peticion: Request, maximo = MAX_BYTES_CUERPO): Promise<FormData> {
  const bytes = await leerCuerpoAcotado(peticion, maximo);
  try {
    return await new Response(bytes, {
      headers: { 'content-type': peticion.headers.get('content-type') ?? '' },
    }).formData();
  } catch {
    throw new ErrorReclamo('DATOS_INVALIDOS');
  }
}

export function zonaIana(zona?: string): string | undefined {
  if (!zona) return undefined;
  try { new Intl.DateTimeFormat('en', { timeZone: zona }); return zona; } catch { return undefined; }
}

export class ConfirmacionPendiente extends Error {
  constructor() { super('Confirma qué documento es.'); this.name = 'ConfirmacionPendiente'; }
  static override [Symbol.hasInstance](valor: unknown): boolean {
    return typeof valor === 'object' && valor !== null && (valor as { name?: unknown }).name === 'ConfirmacionPendiente';
  }
}

export async function leerJsonAcotado(peticion: Request, maximo: number): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await leerCuerpoAcotado(peticion, maximo))) as unknown;
}

export function textoOpcional(formulario: FormData, clave: string): string | undefined {
  const valor = formulario.get(clave);
  if (valor === null || valor === '') return undefined;
  if (typeof valor !== 'string') throw new ErrorReclamo('DATOS_INVALIDOS');
  return valor.trim() || undefined;
}
