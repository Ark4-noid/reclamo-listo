// Llamadas a las rutas de «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 9).
// Mismas reglas que el cliente de reclamos: nunca se muestra texto técnico.
import {
  CodigoError, mensajeError,
  type CrearSuscripcionRespuesta, type DecidirRespuesta, type Fecha, type OpcionDecision,
  type ProcesarRespuesta, type SuscripcionConEventos,
} from '@/contracts';
import { ErrorApi, ErrorRed } from '../clienteApi';
import type { ContactoPeticion, ContactoRespuesta, SuscripcionConEventosVista } from './vistaSuscripcion';

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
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
  if (respuesta.status >= 500 || respuesta.ok) throw new ErrorRed();
  // Un 404 sin cuerpo entendible (por ejemplo, el módulo apagado) se trata como registro inexistente.
  if (respuesta.status === 404) throw new ErrorApi('SUSCRIPCION_NO_EXISTE', mensajeError('SUSCRIPCION_NO_EXISTE'), 404);
  throw new ErrorApi('ERROR_INTERNO', mensajeError('ERROR_INTERNO'), respuesta.status);
}

const JSON_POST = { method: 'POST', headers: { 'Content-Type': 'application/json' } } as const;
const ruta = (id: string) => `/api/suscripciones/${encodeURIComponent(id)}`;

export function crearSuscripcion(formulario: FormData): Promise<CrearSuscripcionRespuesta> {
  return pedir<CrearSuscripcionRespuesta>('/api/suscripciones', { method: 'POST', body: formulario });
}

export function leerSuscripcion(id: string, desde: number, signal?: AbortSignal): Promise<SuscripcionConEventosVista> {
  return pedir<SuscripcionConEventos | SuscripcionConEventosVista>(`${ruta(id)}?desde=${desde}`, { signal });
}

/** R7: guarda a quién avisar, programa el aviso y pasa la suscripción `preparada` a `vigilando`. */
export function enviarContacto(id: string, contacto: ContactoPeticion): Promise<ContactoRespuesta> {
  return pedir<ContactoRespuesta>(`${ruta(id)}/contacto`, { ...JSON_POST, body: JSON.stringify(contacto) });
}

/** Con `fechaCobroManual`, la corrida se repite con la fecha que escribió la persona. */
export function procesarSuscripcion(id: string, fechaCobroManual?: Fecha): Promise<ProcesarRespuesta> {
  return pedir<ProcesarRespuesta>(`${ruta(id)}/procesar`, { ...JSON_POST, body: JSON.stringify(fechaCobroManual ? { fechaCobroManual } : {}) });
}

export function decidirSuscripcion(id: string, decision: OpcionDecision): Promise<DecidirRespuesta> {
  return pedir<DecidirRespuesta>(`${ruta(id)}/decidir`, { ...JSON_POST, body: JSON.stringify({ decision }) });
}
