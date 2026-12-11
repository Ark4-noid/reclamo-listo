import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('next/server', () => ({ after: vi.fn() }));
import { POST } from '@/app/api/casos/[id]/datos/route';
import { DatosProcesar, PrecioBoleto, RespuestaError, RespuestasDatos, SituacionVuelo, Vuelo } from '@/contracts';
import { casoV2Ejemplo, crearContenedorFalso } from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { reiniciarEntradas } from '@/services/entradas/runtime';

const ahora = () => new Date('2026-12-12T15:00:00Z');
let c: ReturnType<typeof crearContenedorFalso>;
beforeEach(() => {
  for (const [k, v] of Object.entries({ ENTRADA_UNICA: '1', USE_FAKES: '1', MAINTENANCE: '0',
    VUELOS: '0', PAISES_HABILITADOS: 'MX', CORREO_PEPPER: '' })) vi.stubEnv(k, v);
  reiniciarContenedor(); reiniciarEnv(); reiniciarEntradas();
  c = crearContenedorFalso({ ahora, correoSilencioso: true });
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
});
afterEach(() => { reiniciarEntradas(); reiniciarContenedor(); reiniciarEnv(); vi.unstubAllEnvs(); });
const enviar = (body: unknown) => POST(new Request('https://ejemplo.test/datos', { method: 'POST',
  body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), { params: Promise.resolve({ id: 'no-importa' }) });

describe('ganchos de datos para vuelos', () => {
  it.each([[-1, false], [0, false], [0.5, false], [1, true], [1_000_000, true], [1_000_000.01, false]])('un solo rango para precio %s', (precio, valido) => {
    const vuelo = casoV2Ejemplo('vuelo').vuelo!;
    expect(PrecioBoleto.safeParse(precio).success).toBe(valido);
    expect(RespuestasDatos.safeParse({ precioBoleto: precio }).success).toBe(valido);
    expect(DatosProcesar.safeParse({ precioBoleto: precio }).success).toBe(valido);
    expect(SituacionVuelo.safeParse({ ...vuelo.situacion, precioBoleto: precio }).success).toBe(valido);
    expect(Vuelo.safeParse({ ...vuelo, precioBoleto: precio }).success).toBe(valido);
  });

  it.each([
    [{ respuestas: { fechaVuelo: 'correo-secreto@example.com' }, versionEsperada: 0 }, 'fechaVuelo'],
    [{ respuestas: { precioBoleto: 1_000_001 }, versionEsperada: 0 }, 'precioBoleto'],
    [{ respuestas: { precioBoleto: 0.5 }, versionEsperada: 0 }, 'precioBoleto'],
    [{ respuestas: { senalados: ['valor-secreto'] }, versionEsperada: 0 }, 'senalados'],
    [{ respuestas: {}, versionEsperada: 'valor-secreto' }, 'versionEsperada'],
    [{ respuestas: { 'clave-secreta@example.com': 'valor-secreto' }, versionEsperada: 0 }, 'respuestas'],
    [{ respuestas: null, versionEsperada: 0 }, 'respuestas'],
    [null, 'cuerpo'],
  ])('400 identifica únicamente el campo %s', async (body, campo) => {
    const r = await enviar(body);
    expect(r.status).toBe(400);
    const texto = await r.text();
    expect(RespuestaError.parse(JSON.parse(texto)).error).toMatchObject({ codigo: 'DATOS_INVALIDOS', campo });
    expect(texto).not.toMatch(/secreto|nombre|correo|foto|1000001/);
  });

  it('JSON malformado identifica cuerpo sin repetir su contenido', async () => {
    const r = await POST(new Request('https://ejemplo.test/datos', { method: 'POST', body: '{secreto' }),
      { params: Promise.resolve({ id: 'no-importa' }) });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el dato indicado.', campo: 'cuerpo' } });
  });

  it('POST acepta fecha ISO y conserva las reglas de versión, cuota y corridas de R17', async () => {
    const caso = await c.servicios.casos.crear({ tipo: 'vuelo', pais: 'MX', persona: null,
      relatoEscrito: 'Mi vuelo tuvo un retraso.', boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    const post = (versionEsperada: number) => POST(new Request('https://ejemplo.test/datos', { method: 'POST',
      body: JSON.stringify({ versionEsperada, respuestas: { fechaVuelo: '2026-12-10', precioBoleto: 1 } }) }),
      { params: Promise.resolve({ id: caso.id }) });
    expect((await post(0)).status).toBe(200);
    expect((await post(0)).status).toBe(409);
    for (let i = 1; i < 8; i++) expect((await post(i)).status).toBe(200);
    expect((await post(8)).status).toBe(429);
    expect(await c.servicios.casos.leer(caso.id)).toMatchObject({ versionDatos: 8, enviosDatos: 8, corridas: 0,
      respuestas: { fechaVuelo: '2026-12-10', precioBoleto: 1 } });
  });
});

// Revisión del PR #90: la fecha del vuelo se valida en el servidor con el «hoy» del país del caso, antes de guardarla.
describe('fechaVuelo en el servidor', () => {
  async function casoVuelo(pais: 'MX' = 'MX') {
    const creado = await c.servicios.casos.crear({ tipo: 'vuelo', persona: null, pais, relatoEscrito: 'Mi vuelo AD 214.', boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    return creado.id;
  }
  const enviarA = (id: string, fechaVuelo: string) => POST(new Request('https://ejemplo.test/datos', { method: 'POST',
    body: JSON.stringify({ respuestas: { fechaVuelo }, versionEsperada: 0 }), headers: { 'content-type': 'application/json' } }),
  { params: Promise.resolve({ id }) });

  it.each([
    ['un día futuro en México (aunque ya sea hoy en otra zona, p. ej. Pacific/Kiritimati)', '2026-12-13'],
    ['una fecha anterior al año 2000', '1999-12-31'],
  ])('%s: 400 DATOS_INVALIDOS con campo fechaVuelo y nada se guarda', async (_n, fecha) => {
    const id = await casoVuelo();
    const r = await enviarA(id, fecha);
    expect(r.status).toBe(400);
    expect(RespuestaError.parse(await r.json()).error).toMatchObject({ codigo: 'DATOS_INVALIDOS', campo: 'fechaVuelo' });
    const caso = (await c.servicios.casos.leer(id))!;
    expect(caso.respuestas.fechaVuelo).toBeUndefined();
    expect(caso.versionDatos).toBe(0);
  });

  it.each([['2026-12-12'], ['2000-01-01'], ['2026-12-05']])('%s (hoy en México o antes) se acepta', async fecha => {
    const id = await casoVuelo();
    const r = await enviarA(id, fecha);
    expect(r.status).toBe(200);
    expect((await c.servicios.casos.leer(id))!.respuestas.fechaVuelo).toBe(fecha);
  });
});

