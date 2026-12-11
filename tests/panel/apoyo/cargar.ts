import { fileURLToPath, pathToFileURL } from 'node:url';

/** Carpeta del panel tal como se carga en Deska. */
export const CARPETA_PANEL = fileURLToPath(new URL('../../../deska-panel/mis-reclamos/', import.meta.url));

export type ResumenPanel = { estado: string; estadoTexto: string; tienda: string | null; producto: string | null };
export type Resultado = { tipo: 'ok'; resumen: ResumenPanel } | { tipo: 'no_existe' } | { tipo: 'sin_conexion' };
export type VistaFila = { titulo: string; texto: string; tono: string; espera: boolean; quitarDestacado: boolean };
export type Pedir = (url: string, opciones: { signal: AbortSignal; method: string; cache: string; credentials: string }) => Promise<Response>;

/** Lo que exporta `app.js`. El panel es JavaScript plano, sin tipos: se declaran aquí. */
export interface LogicaPanel {
  HOST: string;
  CLAVE_CASOS: string;
  MAX_CASOS: number;
  REFRESCO_MS: number;
  TEXTOS: Record<string, string>;
  extraerId(texto: unknown): string | null;
  normalizarLista(valor: unknown): string[];
  urlResumen(id: string): string;
  leerResumen(valor: unknown): ResumenPanel | null;
  consultar(id: string, pedir: Pedir, esperaMaximaMs?: number): Promise<Resultado>;
  titulo(resumen: ResumenPanel): string;
  tono(estado: string): string;
  vistaFila(dato: Resultado | undefined, consultando: boolean): VistaFila;
  revisarEnlace(texto: string, ids: string[]): { ok: true; id: string } | { ok: false; mensaje: string };
}

export async function cargarPanel(): Promise<LogicaPanel> {
  // La ruta se arma en ejecución para que TypeScript no intente tipar el archivo .js.
  const ruta = pathToFileURL(`${CARPETA_PANEL}app.js`).href;
  return (await import(/* @vite-ignore */ ruta)) as LogicaPanel;
}
