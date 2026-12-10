// Reglas de la nota de voz (docs/spec/05-ui.md, sección 2). Sin DOM: se prueban aparte.
import { MAX_BYTES_AUDIO, MIMES_AUDIO } from '@/contracts';

/** A los 90 s la grabación se detiene sola. */
export const MAXIMO_SEGUNDOS = 90;

/** Con 64 kbps, minuto y medio pesa cerca de 0,7 MB: lejos del máximo de la API. */
export const BITS_POR_SEGUNDO = 64_000;

export const SIN_MICROFONO = 'No pudimos usar el micrófono. Escríbenos qué pasó.';
export const MAXIMO_ALCANZADO = 'Llegaste al máximo de un minuto y medio.';

/** Formatos que se piden al navegador, en orden. Chrome graba webm; Safari de iPhone, mp4. */
const CANDIDATOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'] as const;

const EXTENSION: Readonly<Record<(typeof MIMES_AUDIO)[number], string>> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
};

export type NotaDeVoz = { archivo: File; segundos: number };

/** El primer formato que el navegador puede grabar; null si ninguno sirve a la API. */
export function elegirMime(soporta: (mime: string) => boolean): string | null {
  return CANDIDATOS.find(mime => soporta(mime)) ?? null;
}

/** 'audio/webm;codecs=opus' → 'audio/webm'. Null si la API no acepta ese formato. */
export function mimeBase(mime: string): (typeof MIMES_AUDIO)[number] | null {
  const base = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  return (MIMES_AUDIO as readonly string[]).includes(base) ? (base as (typeof MIMES_AUDIO)[number]) : null;
}

/** 12 → '0:12', 83 → '1:23'. */
export function duracionTexto(segundos: number): string {
  const total = Math.max(0, Math.floor(segundos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Arma el archivo que se envía. Null si quedó vacío, pesa demasiado o el formato no sirve. */
export function armarNota(partes: readonly Blob[], mime: string, segundos: number): NotaDeVoz | null {
  const base = mimeBase(mime);
  if (base === null) return null;
  const archivo = new File([...partes], `nota.${EXTENSION[base]}`, { type: base });
  if (archivo.size === 0 || archivo.size > MAX_BYTES_AUDIO) return null;
  return { archivo, segundos: Math.min(Math.max(1, Math.round(segundos)), MAXIMO_SEGUNDOS) };
}
