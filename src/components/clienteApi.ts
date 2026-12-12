// Llamadas a la API por HTTP (docs/spec/06-api-y-contratos.md, sección 3).
import {
  CodigoError, mensajeError,
  type AprobarPeticion, type AprobarRespuesta, type CasoConEventos, type CompletarDatosPeticion,
  type CompletarDatosRespuesta, type CrearCasoRespuesta, type EditarCartaPeticion, type EditarCartaRespuesta,
  type Persona, type ProcesarRespuesta, type SeguimientoPeticion, type SeguimientoRespuesta,
} from '@/contracts';

/** La API respondió con la forma de error acordada. `mensaje` ya es un texto para la persona. */
export class ErrorApi extends Error {
  readonly codigo: CodigoError;
  readonly http: number;
  /** Nombre del dato que falló, si la API lo indica (400 DATOS_INVALIDOS de /datos). Nunca su valor. */
  readonly campo?: string;

  constructor(codigo: CodigoError, mensaje: string, http: number, campo?: string) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.codigo = codigo;
    this.http = http;
    if (campo !== undefined) this.campo = campo;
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

  const error = (cuerpo as { error?: { codigo?: unknown; mensaje?: unknown; campo?: unknown } } | null)?.error;
  const codigo = CodigoError.safeParse(error?.codigo);
  if (codigo.success) {
    const mensaje = typeof error?.mensaje === 'string' && error.mensaje !== '' ? error.mensaje : mensajeError(codigo.data);
    const campo = typeof error?.campo === 'string' && /^[A-Za-z]{1,40}$/.test(error.campo) ? error.campo : undefined;
    throw new ErrorApi(codigo.data, mensaje, respuesta.status, campo);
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

/** Sin `persona` el cuerpo es el de siempre, `{ cartaVersion }` (casos que ya la traen, R5). */
export function aprobarCaso(id: string, cartaVersion: number, persona?: Persona): Promise<AprobarRespuesta> {
  const cuerpo: AprobarPeticion = persona ? { cartaVersion, persona } : { cartaVersion };
  return pedir<AprobarRespuesta>(`${rutaCaso(id)}/aprobar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
}

/** `POST /api/casos/:id/datos` (R17): completar datos o cambiar el país (`respuestas.pais`). */
export function completarDatos(id: string, peticion: CompletarDatosPeticion): Promise<CompletarDatosRespuesta> {
  return pedir<CompletarDatosRespuesta>(`${rutaCaso(id)}/datos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
  });
}

/** `PUT /api/casos/:id/carta` (R17): la persona edita los dos párrafos del Redactor. */
export function editarCarta(id: string, peticion: EditarCartaPeticion): Promise<EditarCartaRespuesta> {
  return pedir<EditarCartaRespuesta>(`${rutaCaso(id)}/carta`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(peticion),
  });
}

export function responderSeguimiento(id: string, respuesta: SeguimientoPeticion['respuesta']): Promise<SeguimientoRespuesta> {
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
