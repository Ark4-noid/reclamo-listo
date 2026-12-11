import { fileURLToPath, pathToFileURL } from 'node:url';
import type { calcularPlazos as CalcularPlazos, NormaPlazo } from '@/services/plazos/calcular';

/** Carpeta del panel tal como se carga en Deska. */
export const CARPETA_PLAZOS = fileURLToPath(new URL('../../../deska-panel/plazos/', import.meta.url));

type Salida = Record<string, unknown> & { error?: string };
export type Consulta = { en: string; accion: string; pais: string; fechaCompra: string | null; resultado: string };

/** Lo que exporta `acciones.js` (JavaScript plano, sin tipos: se declaran aquí). */
export interface AccionesPanel {
  URL_APP: string;
  AVISO_LEGAL: string;
  SIGUIENTE: string;
  MAX_CONSULTAS: number;
  hoyEn(pais: string, ahora: Date): string;
  fechaValida(texto: unknown): boolean;
  accionCalcularPlazos(input: Record<string, unknown>, hoy: string): Salida;
  accionArmarBorrador(input: Record<string, unknown>, hoy: string): Salida;
  responder(accion: string, input: unknown, ahora: Date): Salida | null;
  resumenConsulta(accion: string, input: unknown, salida: Salida, ahora: Date): Consulta;
  normalizarConsultas(valor: unknown): Consulta[];
  agregarConsulta(lista: unknown, consulta: Consulta): Consulta[];
}

/** Lo que exporta `nucleo.js`, la copia generada del núcleo. */
export interface NucleoPanel {
  calcularPlazos: typeof CalcularPlazos;
  NORMAS_TABLA: readonly NormaPlazo[];
}

// La ruta se arma en ejecución para que TypeScript no intente tipar el archivo .js.
const cargar = async <T>(archivo: string): Promise<T> =>
  (await import(/* @vite-ignore */ pathToFileURL(`${CARPETA_PLAZOS}${archivo}`).href)) as T;

export const cargarAcciones = () => cargar<AccionesPanel>('acciones.js');
export const cargarNucleo = () => cargar<NucleoPanel>('nucleo.js');
