import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Clasificacion } from '@/contracts';
import { clasificarConTope, TOPE_CLASIFICACION_MS } from '@/services/entradas/clasificador';
import { ipDePlataforma, leerCuerpoAcotado } from '@/services/entradas/http';

const entrada = { imagen: { mime: 'image/png' as const, bytes: new Uint8Array([1]) } };
const CLASIFICACION: Clasificacion = { tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'documento', senales: ['Moneda MXN'], resumen: 'Ticket' };
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('clasificador con presupuesto de ocho segundos', () => {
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
