import { describe, expect, it } from 'vitest';
import { MAX_BYTES_AUDIO } from '@/contracts';
import { BITS_POR_SEGUNDO, MAXIMO_SEGUNDOS, armarNota, duracionTexto, elegirMime, mimeBase } from '@/components/grabacion';

describe('elegirMime', () => {
  it('prefiere webm con opus (Chrome)', () => {
    expect(elegirMime(() => true)).toBe('audio/webm;codecs=opus');
  });

  it('usa mp4 cuando el navegador no graba webm (Safari de iPhone)', () => {
    expect(elegirMime(m => m === 'audio/mp4')).toBe('audio/mp4');
  });

  it('devuelve null si el navegador no graba nada que sirva', () => {
    expect(elegirMime(() => false)).toBeNull();
  });
});

describe('mimeBase', () => {
  it('quita los parámetros que agrega el navegador', () => {
    expect(mimeBase('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(mimeBase('audio/mp4; codecs=mp4a.40.2')).toBe('audio/mp4');
  });

  it('rechaza formatos que la API no acepta', () => {
    expect(mimeBase('audio/aac')).toBeNull();
    expect(mimeBase('')).toBeNull();
  });
});

describe('duracionTexto', () => {
  it('muestra minutos y segundos', () => {
    expect(duracionTexto(0)).toBe('0:00');
    expect(duracionTexto(12)).toBe('0:12');
    expect(duracionTexto(23.9)).toBe('0:23');
    expect(duracionTexto(83)).toBe('1:23');
    expect(duracionTexto(-4)).toBe('0:00');
  });
});

describe('armarNota', () => {
  it('arma el archivo con el tipo sin parámetros y la extensión del formato', () => {
    const nota = armarNota([new Blob(['abc']), new Blob(['de'])], 'audio/webm;codecs=opus', 23.4);
    expect(nota?.archivo.name).toBe('nota.webm');
    expect(nota?.archivo.type).toBe('audio/webm');
    expect(nota?.archivo.size).toBe(5);
    expect(nota?.segundos).toBe(23);
  });

  it('en Safari el archivo sale como m4a', () => {
    expect(armarNota([new Blob(['abc'])], 'audio/mp4', 5)?.archivo.name).toBe('nota.m4a');
  });

  it('no arma nada si quedó vacía, si pesa demasiado o si el formato no sirve', () => {
    expect(armarNota([], 'audio/webm', 5)).toBeNull();
    expect(armarNota([new Blob([new Uint8Array(MAX_BYTES_AUDIO + 1)])], 'audio/webm', 5)).toBeNull();
    expect(armarNota([new Blob(['abc'])], 'audio/aac', 5)).toBeNull();
  });

  it('la duración nunca pasa del máximo ni baja de un segundo', () => {
    expect(armarNota([new Blob(['abc'])], 'audio/webm', 90.6)?.segundos).toBe(MAXIMO_SEGUNDOS);
    expect(armarNota([new Blob(['abc'])], 'audio/webm', 0.2)?.segundos).toBe(1);
  });

  it('el máximo de tiempo cabe con holgura en el peso que acepta la API', () => {
    expect((BITS_POR_SEGUNDO / 8) * MAXIMO_SEGUNDOS).toBeLessThan(MAX_BYTES_AUDIO / 2);
  });
});
