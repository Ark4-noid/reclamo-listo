// Apoyo de las pruebas de punta a punta: el caso de demo de México y las llamadas a la API por HTTP.
// Las respuestas se validan con los esquemas de `src/contracts`, que son el contrato entre paquetes.
import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import {
  AprobarRespuesta, CasoConEventos, RespuestaError,
  type Caso, type EventoCaso,
} from '@/contracts';

export const RUTA_TICKET = 'demo/mx/ticket-coppel.png';
export const RELATO = readFileSync('demo/mx/relato.txt', 'utf8').trim();
export const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

/** Buzón que simula a la tienda: `DEMO_INBOX` en `webServer.env` de playwright.config.ts. */
export const BUZON_DEMO = 'tienda-demo@example.com';

/** Canal real de la tienda en el caso de demo. Nunca debe ser el destino del correo (CA-17). */
export const CANAL_REAL = 'atencion@coppel.com';

/** Secuencia de `docs/spec/06-api-y-contratos.md`, sección 2: tipo y quién lo emite. */
export const SECUENCIA_ESPERADA: readonly string[] = [
  'caso.estado',
  'agente.inicio lector',
  'agente.inicio escucha',
  'agente.paso lector',
  'agente.resultado lector',
  'agente.resultado escucha',
  'agente.mensaje coordinador>derechos',
  'agente.mensaje coordinador>detective',
  'agente.inicio derechos',
  'agente.inicio detective',
  'agente.paso derechos',
  'agente.paso detective',
  'agente.paso derechos',
  'agente.paso detective',
  'agente.resultado derechos',
  'agente.resultado detective',
  'agente.mensaje derechos>redactor',
  'agente.inicio redactor',
  'agente.resultado redactor',
  'agente.inicio revisor',
  'agente.paso revisor',
  'agente.resultado revisor',
  'caso.estado',
  'caso.listo',
];

export function firma(evento: EventoCaso): string {
  if (evento.tipo === 'agente.mensaje') return `${evento.tipo} ${evento.de}>${evento.para}`;
  if ('agente' in evento) return `${evento.tipo} ${evento.agente}`;
  return evento.tipo;
}

export type Lectura = { caso: Caso; eventos: EventoCaso[]; ahora: string };

const pausa = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function crearCaso(
  api: APIRequestContext,
  cambios: Record<string, string | undefined> = {},
): Promise<string> {
  const r = await crearCasoCrudo(api, cambios);
  expect(r.status(), await r.text()).toBe(201);
  const { id } = (await r.json()) as { id: string };
  expect(id).toBeTruthy();
  return id;
}

/** Igual que `crearCaso`, sin comprobar la respuesta. `undefined` quita el campo. */
export function crearCasoCrudo(
  api: APIRequestContext,
  cambios: Record<string, string | undefined> = {},
  boleta: { name: string; mimeType: string; buffer: Buffer } | null = {
    name: 'ticket.png', mimeType: 'image/png', buffer: readFileSync(RUTA_TICKET),
  },
): Promise<APIResponse> {
  const campos: Record<string, string | undefined> = { ...PERSONA, pais: 'MX', relato: RELATO, ...cambios };
  const multipart: Record<string, string | { name: string; mimeType: string; buffer: Buffer }> = {};
  for (const [clave, valor] of Object.entries(campos)) if (valor !== undefined) multipart[clave] = valor;
  if (boleta) multipart.boleta = boleta;
  return api.post('/api/casos', { multipart });
}

export function procesar(api: APIRequestContext, id: string): Promise<APIResponse> {
  return api.post(`/api/casos/${id}/procesar`);
}

export function aprobar(api: APIRequestContext, id: string, cartaVersion: unknown = 1): Promise<APIResponse> {
  return api.post(`/api/casos/${id}/aprobar`, { data: { cartaVersion } });
}

export function responder(api: APIRequestContext, id: string, respuesta: string): Promise<APIResponse> {
  return api.post(`/api/casos/${id}/seguimiento`, { data: { respuesta } });
}

export async function leer(api: APIRequestContext, id: string, desde?: number): Promise<Lectura> {
  const r = await api.get(`/api/casos/${id}${desde === undefined ? '' : `?desde=${desde}`}`);
  expect(r.status(), await r.text()).toBe(200);
  return CasoConEventos.parse(await r.json());
}

export async function aprobacion(r: APIResponse) {
  expect(r.status(), await r.text()).toBe(200);
  return AprobarRespuesta.parse(await r.json());
}

export async function codigoDe(r: APIResponse): Promise<string> {
  return RespuestaError.parse(await r.json()).error.codigo;
}

/** Sondea como la página (con `desde`) hasta que se cumple la condición. Devuelve todos los eventos vistos. */
export async function sondearHasta(
  api: APIRequestContext,
  id: string,
  listo: (lectura: Lectura, eventos: EventoCaso[]) => boolean,
  o: { eventos?: EventoCaso[]; cadaMs?: number; maximoMs?: number } = {},
): Promise<Lectura> {
  const eventos = o.eventos ?? [];
  const tope = Date.now() + (o.maximoMs ?? 75_000);
  for (;;) {
    const lectura = await leer(api, id, eventos.at(-1)?.seq ?? 0);
    eventos.push(...lectura.eventos);
    if (listo(lectura, eventos)) return { ...lectura, eventos };
    if (Date.now() > tope) throw new Error(`Se acabó el tiempo. Estado: ${lectura.caso.estado}; eventos: ${eventos.length}`);
    await pausa(o.cadaMs ?? 500);
  }
}

const terminada = (l: Lectura) => l.caso.estado !== 'recibido' && l.caso.estado !== 'procesando';

/** Sondea hasta que la corrida termina (bien o mal). */
export function hastaTerminar(api: APIRequestContext, id: string, eventos: EventoCaso[] = []): Promise<Lectura> {
  return sondearHasta(api, id, terminada, { eventos });
}

/** Crea el caso de demo y lo deja en `listo_para_aprobar`. */
export async function casoListo(api: APIRequestContext): Promise<{ id: string; caso: Caso; eventos: EventoCaso[] }> {
  const id = await crearCaso(api);
  expect((await procesar(api, id)).status()).toBe(202);
  const { caso, eventos } = await hastaTerminar(api, id);
  expect(caso.estado, JSON.stringify(caso.error)).toBe('listo_para_aprobar');
  return { id, caso, eventos };
}

/** Segundos que faltan para el recordatorio, según la hora del servidor. */
export function segundosParaElRecordatorio(lectura: Lectura): number {
  const programado = lectura.caso.seguimiento?.programadoPara;
  if (!programado) throw new Error('El caso no tiene seguimiento');
  return (Date.parse(programado) - Date.parse(lectura.ahora)) / 1000;
}

/** Con más espera que esta, el paso automático a «toca seguimiento» no se prueba (falta FOLLOWUP_SECONDS). */
export const ESPERA_MAXIMA_RECORDATORIO_S = 60;
export const MOTIVO_SIN_RECORDATORIO_CORTO =
  'El servidor no tiene FOLLOWUP_SECONDS (o es mayor a 60): el recordatorio queda a días y no se puede esperar. ' +
  'Corre el servidor con FOLLOWUP_SECONDS=15 para probar el paso automático a «toca seguimiento».';
