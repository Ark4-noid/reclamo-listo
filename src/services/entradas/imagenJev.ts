// Preparación de la foto para el clasificador rápido (Jev). Jev rechaza, sin redimensionar, toda imagen con un lado
// fuera de 280 a 1568 px o que no sea PNG ni JPEG. La foto que sube la interfaz ya viene reducida en el navegador
// (lado mayor 1600, JPEG); aquí se ajusta al rango exacto. Usa sharp, que Next ya instala para optimizar imágenes:
// se carga solo cuando el clasificador rápido está activo, y si no carga, clasifica Claude como siempre.
import type { Imagen } from '@/contracts';

export const LADO_MIN_JEV = 280;
export const LADO_MAX_JEV = 1568;

export type FormatoJev = 'png' | 'jpg';
export type ImagenJev = { bytes: Uint8Array; formato: FormatoJev; ancho: number; alto: number };
export type PrepararImagenJev = (imagen: Imagen) => Promise<ImagenJev>;

export type MedidasJev = {
  /** Medidas de la imagen escalada, sin deformar. */
  ancho: number;
  alto: number;
  /** Lienzo final: igual a la imagen, o más grande con relleno blanco si un lado no alcanza el mínimo. */
  lienzoAncho: number;
  lienzoAlto: number;
};

const acotar = (n: number) => Math.min(LADO_MAX_JEV, Math.max(1, Math.round(n)));

export function dentroDeRangoJev(ancho: number, alto: number): boolean {
  return [ancho, alto].every(l => Number.isInteger(l) && l >= LADO_MIN_JEV && l <= LADO_MAX_JEV);
}

/**
 * Escala para que el lado mayor quepa en 1568 y el menor llegue a 280. Si la proporción es tan extrema que no
 * caben las dos cosas, gana el máximo y el lado corto se rellena hasta 280. Con ambos lados en 280–1568,
 * el área queda dentro de 78.400–2.458.624 px, el otro límite de Jev.
 */
export function medidasParaJev(ancho: number, alto: number): MedidasJev {
  if (!(ancho > 0) || !(alto > 0)) throw new RangeError('Medidas de imagen inválidas');
  const mayor = Math.max(ancho, alto);
  const menor = Math.min(ancho, alto);
  let escala = Math.min(1, LADO_MAX_JEV / mayor);
  if (menor * escala < LADO_MIN_JEV) escala = Math.min(LADO_MIN_JEV / menor, LADO_MAX_JEV / mayor);
  const a = acotar(ancho * escala);
  const h = acotar(alto * escala);
  return { ancho: a, alto: h, lienzoAncho: Math.max(a, LADO_MIN_JEV), lienzoAlto: Math.max(h, LADO_MIN_JEV) };
}

const BLANCO = { r: 255, g: 255, b: 255, alpha: 1 };

/** Endereza, escala y rellena. Una foto PNG o JPEG que ya cumple se envía tal cual, sin recomprimir. */
export const prepararImagenJev: PrepararImagenJev = async ({ bytes }) => {
  const { default: sharp } = await import('sharp');
  const entrada = sharp(bytes, { limitInputPixels: 50_000_000 });
  const meta = await entrada.metadata();
  const girada = (meta.orientation ?? 1) >= 5;
  const ancho = girada ? meta.height : meta.width;
  const alto = girada ? meta.width : meta.height;
  if (!ancho || !alto) throw new RangeError('Imagen sin medidas');
  const formato = meta.format === 'png' ? 'png' : meta.format === 'jpeg' ? 'jpg' : null;
  if (formato && (meta.orientation ?? 1) === 1 && dentroDeRangoJev(ancho, alto)) {
    return { bytes, formato, ancho, alto };
  }
  const m = medidasParaJev(ancho, alto);
  const salida = await entrada
    .rotate()
    .resize(m.ancho, m.alto, { fit: 'fill' })
    .extend({ right: m.lienzoAncho - m.ancho, bottom: m.lienzoAlto - m.alto, background: BLANCO })
    .flatten({ background: BLANCO })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { bytes: new Uint8Array(salida), formato: 'jpg', ancho: m.lienzoAncho, alto: m.lienzoAlto };
};
