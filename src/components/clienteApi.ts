// Llamadas a la API por HTTP (docs/spec/06-api-y-contratos.md, sección 3).
import {
  CodigoError, mensajeError,
  type AprobarRespuesta, type CasoConEventos, type CrearCasoRespuesta,
  type ProcesarRespuesta, type SeguimientoRespuesta,
} from '@/contracts';

/** La API respondió con la forma de error acordada. `mensaje` ya es un texto para la persona. */
export class ErrorApi extends Error {
  readonly codigo: CodigoError;
  readonly http: number;

  constructor(codigo: CodigoError, mensaje: string, http: number) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.codigo = codigo;
    this.http = http;
  }
}

/** No hubo respuesta: sin conexión, corte o respuesta ilegible. */
export class ErrorRed extends Error {
  constructor() {
    super('Sin conexión');
    this.name = 'ErrorRed';
  }
}

export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, { cache: 'no-store', ...opciones });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ErrorRed();
  }

  let cuerpo: unknown = null;
  try {
    cuerpo = await respuesta.json();
  } catch {
    cuerpo = null;
  }

  if (respuesta.ok && cuerpo !== null) return cuerpo as T;

  const error = (cuerpo as { error?: { codigo?: unknown; mensaje?: unknown } } | null)?.error;
  const codigo = CodigoError.safeParse(error?.codigo);
  if (codigo.success) {
    const mensaje = typeof error?.mensaje === 'string' && error.mensaje !== '' ? error.mensaje : mensajeError(codigo.data);
    throw new ErrorApi(codigo.data, mensaje, respuesta.status);
  }
  // Una respuesta que no entendemos nunca muestra texto técnico.
  if (respuesta.status >= 500 || respuesta.ok) throw new ErrorRed();
  throw new ErrorApi('ERROR_INTERNO', mensajeError('ERROR_INTERNO'), respuesta.status);
}

const rutaCaso = (id: string) => `/api/casos/${encodeURIComponent(id)}`;

export function leerCaso(id: string, desde: number, signal?: AbortSignal): Promise<CasoConEventos> {
  return pedir<CasoConEventos>(`${rutaCaso(id)}?desde=${desde}`, { signal });
}

export function procesarCaso(id: string): Promise<ProcesarRespuesta> {
  return pedir<ProcesarRespuesta>(`${rutaCaso(id)}/procesar`, { method: 'POST' });
}

export function aprobarCaso(id: string, cartaVersion: number): Promise<AprobarRespuesta> {
  return pedir<AprobarRespuesta>(`${rutaCaso(id)}/aprobar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cartaVersion }),
  });
}

export function responderSeguimiento(id: string, respuesta: 'resuelto' | 'sin_respuesta'): Promise<SeguimientoRespuesta> {
  return pedir<SeguimientoRespuesta>(`${rutaCaso(id)}/seguimiento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ respuesta }),
  });
}

export function crearCaso(formulario: FormData): Promise<CrearCasoRespuesta> {
  return pedir<CrearCasoRespuesta>('/api/casos', { method: 'POST', body: formulario });
}

export function urlPdf(id: string): string {
  return `${rutaCaso(id)}/pdf`;
}
