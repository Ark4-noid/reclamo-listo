import { describe, expect, it } from 'vitest';
import { MAX_BYTES_BOLETA } from '@/contracts';
import {
  ErrorFoto, INTENTOS, PESO_MAXIMO, medidasReducidas, pareceImagen, reducirImagen, type ImagenAbierta,
} from '@/components/reducirFoto';

/** Imagen simulada: el peso del JPEG lo decide `peso`. Anota cada intento. */
function imagen(ancho: number, alto: number, peso: (ancho: number, alto: number, calidad: number) => number) {
  const llamadas: { ancho: number; alto: number; calidad: number }[] = [];
  const abierta: ImagenAbierta = {
    ancho,
    alto,
    aJpeg: async (a, b, calidad) => {
      llamadas.push({ ancho: a, alto: b, calidad });
      return new Blob([new Uint8Array(peso(a, b, calidad))], { type: 'image/jpeg' });
    },
  };
  return { abierta, llamadas };
}

describe('medidasReducidas', () => {
  it('reduce una foto horizontal al lado máximo sin deformarla', () => {
    expect(medidasReducidas(4000, 3000, 1600)).toEqual({ ancho: 1600, alto: 1200 });
  });

  it('reduce una foto vertical por su lado mayor', () => {
    expect(medidasReducidas(3024, 4032, 1600)).toEqual({ ancho: 1200, alto: 1600 });
  });

  it('nunca agranda una foto chica', () => {
    expect(medidasReducidas(800, 600, 1600)).toEqual({ ancho: 800, alto: 600 });
  });

  it('una tira muy larga conserva al menos un píxel de ancho', () => {
    expect(medidasReducidas(2, 20000, 1600)).toEqual({ ancho: 1, alto: 1600 });
  });

  it('rechaza medidas imposibles', () => {
    expect(() => medidasReducidas(0, 100, 1600)).toThrow(ErrorFoto);
    expect(() => medidasReducidas(Number.NaN, 100, 1600)).toThrow(ErrorFoto);
  });
});

describe('reducirImagen', () => {
  it('deja margen bajo el tope de la API', () => {
    expect(PESO_MAXIMO).toBeLessThan(MAX_BYTES_BOLETA);
  });

  it('usa el primer intento si ya cabe', async () => {
    const { abierta, llamadas } = imagen(4000, 3000, () => 300_000);
    const jpeg = await reducirImagen(abierta);
    expect(jpeg.size).toBe(300_000);
    expect(jpeg.type).toBe('image/jpeg');
    expect(llamadas).toEqual([{ ancho: 1600, alto: 1200, calidad: INTENTOS[0]!.calidad }]);
  });

  it('baja calidad y tamaño hasta que cabe', async () => {
    // Pesa según los píxeles y la calidad: solo cabe desde 1280 px.
    const { abierta, llamadas } = imagen(4000, 3000, (a, b, q) => Math.round(a * b * q * 0.8));
    const jpeg = await reducirImagen(abierta);
    expect(jpeg.size).toBeLessThanOrEqual(PESO_MAXIMO);
    expect(llamadas).toHaveLength(3);
    expect(llamadas.at(-1)).toEqual({ ancho: 1280, alto: 960, calidad: 0.7 });
  });

  it('respeta el peso máximo que se le pide', async () => {
    const { abierta, llamadas } = imagen(1000, 1000, (a) => a * 100);
    const jpeg = await reducirImagen(abierta, 85_000);
    expect(jpeg.size).toBe(80_000);
    expect(llamadas.at(-1)?.ancho).toBe(800);
  });

  it('si ningún intento cabe, avisa que la foto pesa demasiado', async () => {
    const { abierta, llamadas } = imagen(4000, 3000, () => 2_000_000);
    await expect(reducirImagen(abierta)).rejects.toMatchObject({ name: 'ErrorFoto', motivo: 'muy_pesada' });
    expect(llamadas).toHaveLength(INTENTOS.length);
  });

  it('no acepta un resultado vacío', async () => {
    const { abierta } = imagen(100, 100, () => 0);
    await expect(reducirImagen(abierta)).rejects.toMatchObject({ motivo: 'muy_pesada' });
  });
});

describe('pareceImagen', () => {
  it('acepta imágenes y rechaza otros archivos', () => {
    expect(pareceImagen({ type: 'image/jpeg' })).toBe(true);
    expect(pareceImagen({ type: 'image/heic' })).toBe(true);
    expect(pareceImagen({ type: 'application/pdf' })).toBe(false);
    expect(pareceImagen({ type: '' })).toBe(false);
  });
});
