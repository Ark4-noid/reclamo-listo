import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  dentroDeRangoJev, LADO_MAX_JEV, LADO_MIN_JEV, medidasParaJev, prepararImagenJev,
} from '@/services/entradas/imagenJev';

const area = (m: { lienzoAncho: number; lienzoAlto: number }) => m.lienzoAncho * m.lienzoAlto;

async function imagen(ancho: number, alto: number, formato: 'png' | 'jpeg' | 'webp' = 'jpeg') {
  const base = sharp({ create: { width: ancho, height: alto, channels: 3, background: { r: 30, g: 90, b: 160 } } });
  return new Uint8Array(await base.toFormat(formato).toBuffer());
}

describe('medidas para Jev (280 a 1568 px por lado)', () => {
  it.each([
    [1600, 1200, 1568, 1176],
    [1200, 1600, 1176, 1568],
    [4032, 3024, 1568, 1176],
    [900, 640, 900, 640],
    [200, 150, 373, 280],
    [140, 300, 280, 600],
  ])('%i×%i → %i×%i sin deformar', (ancho, alto, a, h) => {
    const m = medidasParaJev(ancho, alto);
    expect([m.ancho, m.alto]).toEqual([a, h]);
    expect([m.lienzoAncho, m.lienzoAlto]).toEqual([a, h]);
  });

  it('una proporción extrema gana el máximo y rellena el lado corto hasta 280', () => {
    const m = medidasParaJev(3000, 300);
    expect([m.ancho, m.alto]).toEqual([1568, 157]);
    expect([m.lienzoAncho, m.lienzoAlto]).toEqual([1568, 280]);
  });

  it.each([[1, 1], [1, 5000], [5000, 1], [279, 1569], [10_000, 10_000], [281, 281]])(
    'el lienzo de %i×%i siempre cumple los límites de lado y área', (ancho, alto) => {
      const m = medidasParaJev(ancho, alto);
      expect(dentroDeRangoJev(m.lienzoAncho, m.lienzoAlto)).toBe(true);
      expect(area(m)).toBeGreaterThanOrEqual(LADO_MIN_JEV ** 2);
      expect(area(m)).toBeLessThanOrEqual(LADO_MAX_JEV ** 2);
    },
  );

  it('rechaza medidas imposibles', () => {
    expect(() => medidasParaJev(0, 100)).toThrow(RangeError);
    expect(() => medidasParaJev(Number.NaN, 100)).toThrow(RangeError);
  });
});

describe('preparar la foto para Jev', () => {
  it('una foto PNG o JPEG que ya cumple se envía tal cual', async () => {
    const pase = new Uint8Array(readFileSync('demo/vuelo/pase-abordar-aero-demo.png'));
    const r = await prepararImagenJev({ mime: 'image/png', bytes: pase });
    expect(r).toMatchObject({ formato: 'png', ancho: 764, alto: 314 });
    expect(r.bytes).toBe(pase);
  });

  it.each([
    [1600, 1200, 'jpeg', 1568, 1176],
    [200, 150, 'png', 373, 280],
    [3000, 300, 'jpeg', 1568, 280],
    [800, 600, 'webp', 800, 600],
  ] as const)('%i×%i %s → JPEG %i×%i', async (ancho, alto, formato, a, h) => {
    const r = await prepararImagenJev({ mime: `image/${formato}`, bytes: await imagen(ancho, alto, formato) });
    expect(r).toMatchObject({ formato: 'jpg', ancho: a, alto: h });
    const meta = await sharp(r.bytes).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', a, h]);
  });

  it('endereza una foto con orientación EXIF', async () => {
    const girada = new Uint8Array(await sharp(await imagen(600, 400)).withMetadata({ orientation: 6 }).jpeg().toBuffer());
    const r = await prepararImagenJev({ mime: 'image/jpeg', bytes: girada });
    expect([r.ancho, r.alto]).toEqual([400, 600]);
    const meta = await sharp(r.bytes).metadata();
    expect([meta.width, meta.height, meta.orientation ?? 1]).toEqual([400, 600, 1]);
  });

  it('bytes que no son imagen lanzan (el llamador clasifica con Claude)', async () => {
    await expect(prepararImagenJev({ mime: 'image/jpeg', bytes: new Uint8Array([1, 2, 3]) })).rejects.toThrow();
  });
});
