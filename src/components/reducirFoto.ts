// Reducción de la foto en el navegador, antes de subirla: la API acepta hasta 1 MB.
// El cálculo y la elección del intento son código puro; solo `reducirFoto` usa el navegador.
import { MAX_BYTES_BOLETA } from '@/contracts';

/** Margen bajo el tope de la API. */
export const PESO_MAXIMO = Math.floor(MAX_BYTES_BOLETA * 0.9);

/** De más a menos calidad. Se usa el primero cuyo resultado cabe. */
export const INTENTOS: readonly { lado: number; calidad: number }[] = [
  { lado: 1600, calidad: 0.82 },
  { lado: 1600, calidad: 0.7 },
  { lado: 1280, calidad: 0.7 },
  { lado: 1024, calidad: 0.6 },
  { lado: 800, calidad: 0.5 },
];

export type MotivoFoto = 'no_es_imagen' | 'muy_pesada';

export class ErrorFoto extends Error {
  readonly motivo: MotivoFoto;

  constructor(motivo: MotivoFoto) {
    super(motivo);
    this.name = 'ErrorFoto';
    this.motivo = motivo;
  }
}

export const TEXTO_ERROR_FOTO: Readonly<Record<MotivoFoto, string>> = {
  no_es_imagen: 'Eso no parece una foto. Elige una imagen de tu ticket.',
  muy_pesada: 'La foto pesa demasiado. Prueba con otra, tomada un poco más de lejos.',
};

export function pareceImagen(archivo: { type: string }): boolean {
  return archivo.type.startsWith('image/');
}

/** Medidas que caben en `ladoMaximo` sin deformar. Nunca agranda. */
export function medidasReducidas(ancho: number, alto: number, ladoMaximo: number): { ancho: number; alto: number } {
  const mayor = Math.max(ancho, alto);
  if (!(mayor > 0) || !(Math.min(ancho, alto) > 0)) throw new ErrorFoto('no_es_imagen');
  const escala = Math.min(1, ladoMaximo / mayor);
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  };
}

/** Una imagen ya abierta, capaz de entregarse como JPEG a una medida y calidad dadas. */
export type ImagenAbierta = {
  ancho: number;
  alto: number;
  aJpeg: (ancho: number, alto: number, calidad: number) => Promise<Blob>;
};

/** Prueba los intentos en orden y devuelve el primer JPEG que pesa `pesoMaximo` o menos. */
export async function reducirImagen(imagen: ImagenAbierta, pesoMaximo: number = PESO_MAXIMO): Promise<Blob> {
  for (const intento of INTENTOS) {
    const { ancho, alto } = medidasReducidas(imagen.ancho, imagen.alto, intento.lado);
    const jpeg = await imagen.aJpeg(ancho, alto, intento.calidad);
    if (jpeg.size > 0 && jpeg.size <= pesoMaximo) return jpeg;
  }
  throw new ErrorFoto('muy_pesada');
}

type Fuente = { ancho: number; alto: number; dibujable: CanvasImageSource; cerrar: () => void };

async function abrir(archivo: Blob): Promise<Fuente> {
  if (typeof createImageBitmap === 'function') {
    try {
      const mapa = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
      return { ancho: mapa.width, alto: mapa.height, dibujable: mapa, cerrar: () => mapa.close() };
    } catch {
      // Algunos navegadores no abren así ciertos formatos: se intenta con <img>.
    }
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { ancho: img.naturalWidth, alto: img.naturalHeight, dibujable: img, cerrar: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ErrorFoto('no_es_imagen');
  }
}

/** Reduce la foto elegida a un JPEG que la API acepta. Lanza `ErrorFoto`. */
export async function reducirFoto(archivo: File): Promise<File> {
  if (!pareceImagen(archivo)) throw new ErrorFoto('no_es_imagen');
  const fuente = await abrir(archivo);
  try {
    const jpeg = await reducirImagen({
      ancho: fuente.ancho,
      alto: fuente.alto,
      aJpeg: (ancho, alto, calidad) => new Promise<Blob>((resolver, rechazar) => {
        const lienzo = document.createElement('canvas');
        lienzo.width = ancho;
        lienzo.height = alto;
        const ctx = lienzo.getContext('2d');
        if (!ctx) {
          rechazar(new ErrorFoto('no_es_imagen'));
          return;
        }
        // Fondo blanco: un PNG con transparencia no debe quedar negro.
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, ancho, alto);
        ctx.drawImage(fuente.dibujable, 0, 0, ancho, alto);
        lienzo.toBlob(b => (b ? resolver(b) : rechazar(new ErrorFoto('no_es_imagen'))), 'image/jpeg', calidad);
      }),
    });
    return new File([jpeg], 'ticket.jpg', { type: 'image/jpeg' });
  } finally {
    fuente.cerrar();
  }
}
