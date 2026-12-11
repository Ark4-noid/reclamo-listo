import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('ai', () => ({ generateObject: vi.fn() }));
import { generateObject, type LanguageModel } from 'ai';
import type { Clasificacion } from '@/contracts';
import { clasificarConTope, crearClasificadorReal, TOPE_CLASIFICACION_MS } from '@/services/entradas/clasificador';
import { ipDePlataforma, leerCuerpoAcotado } from '@/services/entradas/http';
import { detectarMime, validarAudio, validarFoto } from '@/services/entradas/archivos';

const entrada = { imagen: { mime: 'image/png' as const, bytes: new Uint8Array([1]) } };
const CLASIFICACION: Clasificacion = { tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'documento', senales: ['Moneda MXN'], resumen: 'Ticket' };
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('clasificador con presupuesto de ocho segundos', () => {
  it('acota la salida del modelo además del tiempo y los reintentos', async () => {
    vi.mocked(generateObject).mockResolvedValue({ object: CLASIFICACION } as Awaited<ReturnType<typeof generateObject>>);
    await crearClasificadorReal({} as LanguageModel)(entrada, new AbortController().signal);
    expect(generateObject).toHaveBeenCalledWith(expect.objectContaining({ maxOutputTokens: 512, maxRetries: 0 }));
  });
  it('aborta y responde otro a los 8 s aunque el proveedor ignore la señal', async () => {
    vi.useFakeTimers(); let signal: AbortSignal | undefined;
    const resultado = clasificarConTope((_, s) => { signal = s; return new Promise<Clasificacion>(() => {}); }, entrada);
    await vi.advanceTimersByTimeAsync(TOPE_CLASIFICACION_MS);
    expect(await resultado).toMatchObject({ tipo: 'otro', confianza: 0 }); expect(signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('fallos y datos inválidos no impiden subir ni dejan temporizadores', async () => {
    vi.useFakeTimers();
    expect(await clasificarConTope(async () => { throw new Error('Sin red'); }, entrada)).toMatchObject({ tipo: 'otro' });
    expect(await clasificarConTope(async () => ({ ...CLASIFICACION, confianza: 2 }), entrada)).toMatchObject({ tipo: 'otro' });
    expect(vi.getTimerCount()).toBe(0);
  });
  it('el documento gana a la zona horaria; sin respaldo usa zona y finalmente MX', async () => {
    expect(await clasificarConTope(async () => CLASIFICACION, { ...entrada, zonaHoraria: 'America/Santiago' })).toMatchObject({ pais: 'MX', paisOrigen: 'documento' });
    const sinPais = async () => ({ ...CLASIFICACION, pais: null });
    expect(await clasificarConTope(sinPais, { ...entrada, zonaHoraria: 'America/Punta_Arenas' })).toMatchObject({ pais: 'CL', paisOrigen: 'zona_horaria' });
    expect(await clasificarConTope(sinPais, { ...entrada, zonaHoraria: 'America/Cancun' })).toMatchObject({ pais: 'MX', paisOrigen: 'zona_horaria' });
    expect(await clasificarConTope(sinPais, entrada)).toMatchObject({ pais: 'MX', paisOrigen: 'supuesto' });
  });
});

describe('firmas de los archivos', () => {
  const ascii = (s: string) => new TextEncoder().encode(s);
  it.each([
    ['image/jpeg', new Uint8Array([0xff, 0xd8, 0xff])],
    ['image/png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
    ['image/webp', ascii('RIFF0000WEBP')],
  ])('admite %s solo si los bytes coinciden', (mime, bytes) => {
    expect(validarFoto(bytes as Uint8Array, mime as string)).toBe(mime);
    expect(() => validarFoto(bytes as Uint8Array, 'audio/webm')).toThrow();
  });
  it.each([
    ['audio/webm', new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])], ['audio/ogg', ascii('OggS')],
    ['audio/mp4', ascii('0000ftypM4A ')], ['audio/mpeg', ascii('ID3')],
    ['audio/mpeg', new Uint8Array([0xff, 0xfb, 0x90])], ['audio/wav', ascii('RIFF0000WAVE')],
  ])('admite %s por su firma y tolera parámetros MIME', (mime, bytes) => {
    expect(validarAudio(bytes as Uint8Array, `${mime};codecs=demo`)).toBe(mime);
    expect(() => validarAudio(bytes as Uint8Array, 'image/png')).toThrow();
  });
  it('reconoce HEIC y no lo admite ni como PNG ni como audio MP4', () => {
    const heic = ascii('0000ftypheic');
    expect(detectarMime(heic)).toBe('image/heic');
    expect(() => validarFoto(heic, 'image/png')).toThrow();
    expect(() => validarFoto(heic, 'image/heic')).toThrow();
    expect(() => validarAudio(heic, 'audio/mp4')).toThrow();
    expect(detectarMime(new Uint8Array())).toBeNull();
  });
});

describe('límites de transporte', () => {
  it('ninguna cabecera de IP se confía fuera de Vercel', () => {
    vi.stubEnv('VERCEL', '');
    expect(ipDePlataforma(new Request('http://localhost', { headers: { 'x-vercel-forwarded-for': '192.0.2.1', 'x-forwarded-for': '198.51.100.1' } }))).toBe('local');
    vi.stubEnv('VERCEL', '1');
    expect(ipDePlataforma(new Request('http://localhost', { headers: { 'x-forwarded-for': '198.51.100.1' } }))).toBe('desconocida');
    expect(ipDePlataforma(new Request('http://localhost', { headers: { 'x-vercel-forwarded-for': '192.0.2.1, 198.51.100.1' } }))).toBe('desconocida');
  });
  it('acota bytes reales aunque falte o mienta Content-Length', async () => {
    const req = new Request('http://localhost', { method: 'POST', body: new Uint8Array(11), headers: { 'content-length': '1' } });
    await expect(leerCuerpoAcotado(req, 10)).rejects.toMatchObject({ codigo: 'ARCHIVO_GRANDE' });
  });
});
