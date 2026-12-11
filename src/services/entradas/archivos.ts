import { ErrorReclamo, MimeAudio, MimeBoleta } from '@/contracts';

const MIME = {
  jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic',
  webm: 'audio/webm', ogg: 'audio/ogg', mp4: 'audio/mp4', mpeg: 'audio/mpeg', wav: 'audio/wav',
} as const;
type MimeDetectado = (typeof MIME)[keyof typeof MIME];
const texto = (b: Uint8Array, desde: number, largo: number) => String.fromCharCode(...b.slice(desde, desde + largo));
const empieza = (b: Uint8Array, firma: readonly number[]) => firma.every((n, i) => b[i] === n);

/** Only supported signatures are accepted; MIME supplied by the client is never evidence. */
export function detectarMime(bytes: Uint8Array): MimeDetectado | null {
  if (empieza(bytes, [0xff, 0xd8, 0xff])) return MIME.jpeg;
  if (empieza(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return MIME.png;
  if (texto(bytes, 0, 4) === 'RIFF' && bytes.length >= 12) {
    if (texto(bytes, 8, 4) === 'WEBP') return MIME.webp;
    if (texto(bytes, 8, 4) === 'WAVE') return MIME.wav;
  }
  if (empieza(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return MIME.webm;
  if (texto(bytes, 0, 4) === 'OggS') return MIME.ogg;
  if (texto(bytes, 0, 3) === 'ID3' || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0)) return MIME.mpeg;
  if (bytes.length >= 12 && texto(bytes, 4, 4) === 'ftyp') {
    const marcas = texto(bytes, 8, Math.min(bytes.length - 8, 56));
    if (/heic|heix|hevc|hevx|heim|heis|mif1|msf1|avif|avis/.test(marcas)) return MIME.heic;
    return MIME.mp4;
  }
  return null;
}

function exigirCoincidencia(bytes: Uint8Array, declarado: string): MimeDetectado {
  const detectado = detectarMime(bytes);
  if (!detectado || detectado !== declarado.split(';')[0]?.trim().toLowerCase()) throw new ErrorReclamo('DATOS_INVALIDOS');
  return detectado;
}

export const validarFoto = (bytes: Uint8Array, declarado: string) => MimeBoleta.parse(exigirCoincidencia(bytes, declarado));
export const validarAudio = (bytes: Uint8Array, declarado: string) => MimeAudio.parse(exigirCoincidencia(bytes, declarado));
