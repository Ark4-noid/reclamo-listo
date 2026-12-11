import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { POST } from '@/app/api/acciones/route';
import { reiniciarAcciones } from '@/services/acciones/entorno';
import { ID_CASO, OTRO_SECRETO, SECRETO, crearBancoAcciones, leerSus, solicitudesSus, type BancoAcciones } from '../servicios/acciones/banco';

const BASE = 'http://localhost:3000';
const previo = { ...process.env };
let b: BancoAcciones;

function instalar() {
  b = crearBancoAcciones();
  const g = globalThis as { __reclamoListo?: unknown; __reclamoListoAcciones?: unknown };
  g.__reclamoListo = b.contenedor;
  g.__reclamoListoAcciones = b.almacen;
}

/** Lo que manda nuestra página: JSON, mismo origen. */
const MISMO_SITIO = { origin: BASE, 'sec-fetch-site': 'same-origin' };
const json = (cuerpo: unknown, ip = '203.0.113.7') => POST(new Request(`${BASE}/api/acciones`, {
  method: 'POST', body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...MISMO_SITIO },
}));
const formulario = (campos: Record<string, string>, cabeceras: Record<string, string> = MISMO_SITIO) => POST(new Request(`${BASE}/api/acciones`, {
  method: 'POST', body: new URLSearchParams(campos).toString(),
  headers: { 'content-type': 'application/x-www-form-urlencoded', ...cabeceras },
}));
const conCabeceras = (cuerpo: string, cabeceras: Record<string, string>) => POST(new Request(`${BASE}/api/acciones`, {
  method: 'POST', body: cuerpo, headers: cabeceras,
}));
const cuerpo = async (r: Response) => (await r.json()) as { destino?: string; decision?: string; error?: { codigo: string } };

beforeEach(() => {
  process.env.USE_FAKES = '1';
  process.env.ACTION_TOKEN_SECRET = SECRETO;
  delete process.env.MAINTENANCE;
  reiniciarEnv();
  instalar();
});
afterEach(() => {
  process.env = { ...previo };
  reiniciarEnv();
  reiniciarContenedor();
  reiniciarAcciones();
  vi.restoreAllMocks();
});

describe('POST /api/acciones — códigos (R1)', () => {
  it('200 { destino } y el caso queda resuelto (EV-52)', async () => {
    b.sembrarCaso();
    const r = await json({ token: b.token('caso', ID_CASO, 'resuelto') });
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await cuerpo(r)).toEqual({ destino: `/caso/${ID_CASO}` });
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('EV-53: doble POST con el mismo token: el mismo 200 y un solo cambio', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const r1 = await json({ token });
    const escrituras = b.escrituras.casos;
    const r2 = await json({ token });
    expect([r1.status, r2.status]).toEqual([200, 200]);
    expect(await cuerpo(r2)).toEqual({ destino: `/caso/${ID_CASO}` });
    expect(b.escrituras.casos).toBe(escrituras);
  });

  it('EV-104: doble POST simultáneo: 200 y 202 EN_CURSO; al reintentar, 200', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const [r1, r2] = await Promise.all([json({ token }), json({ token })]);
    expect([r1.status, r2.status].sort()).toEqual([200, 202]);
    const en = [r1, r2].find(r => r.status === 202)!;
    expect((await cuerpo(en)).error?.codigo).toBe('EN_CURSO');
    expect((await json({ token })).status).toBe(200);
  });

  it('409 YA_DECIDIDO con la decisión cuando el otro botón ya decidió', async () => {
    b.sembrarCaso();
    await json({ token: b.token('caso', ID_CASO, 'resuelto') });
    const r = await json({ token: b.token('caso', ID_CASO, 'sin_respuesta') });
    expect(r.status).toBe(409);
    expect(await cuerpo(r)).toMatchObject({ error: { codigo: 'YA_DECIDIDO' }, decision: 'resuelto' });
  });

  it('EV-55: un carácter cambiado: 400 TOKEN_INVALIDO, sin revelar si el caso existe ni escribir', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const cambiado = `${token.slice(0, 10)}${token[10] === 'A' ? 'B' : 'A'}${token.slice(11)}`;
    const conCaso = await json({ token: cambiado });
    const otro = b.token('caso', 'caso_que_no_existe_000001', 'resuelto');
    const sinCaso = await json({ token: `${otro.slice(0, 10)}${otro[10] === 'A' ? 'B' : 'A'}${otro.slice(11)}` });
    expect(conCaso.status).toBe(400);
    expect(await cuerpo(conCaso)).toEqual(await cuerpo(sinCaso));
    expect(b.escrituras.casos).toBe(0);
  });

  it('firmado con otro secreto: 400 TOKEN_INVALIDO', async () => {
    b.sembrarCaso();
    const r = await json({ token: b.token('caso', ID_CASO, 'resuelto', { secreto: OTRO_SECRETO }) });
    expect(r.status).toBe(400);
    expect((await cuerpo(r)).error?.codigo).toBe('TOKEN_INVALIDO');
  });

  it('EV-56: token vencido: 410 TOKEN_VENCIDO y nada cambia', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto', { exp: Math.floor(b.ahora().getTime() / 1000) + 60 });
    b.avanzar(61);
    const r = await json({ token });
    expect(r.status).toBe(410);
    expect((await cuerpo(r)).error?.codigo).toBe('TOKEN_VENCIDO');
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado');
  });

  it('EV-57: token de reclamo con una opción de suscripción: 400', async () => {
    const id = await b.suscripcion();
    const r = await json({ token: b.token('caso', ID_CASO, 'resuelto'), opcion: 'cancelar' });
    expect(r.status).toBe(400);
    expect((await leerSus(b, id)).decision).toBeNull();
  });

  it('registro vencido (R8): 404', async () => {
    const r = await json({ token: b.token('caso', 'caso_que_ya_vencio_00001', 'resuelto') });
    expect(r.status).toBe(404);
  });

  it('suscripción: «Cancelar» envía una sola solicitud aunque se confirme dos veces', async () => {
    const id = await b.suscripcion();
    const token = b.token('suscripcion', id, 'cancelar');
    expect((await json({ token })).status).toBe(200);
    expect((await json({ token })).status).toBe(200);
    expect(solicitudesSus(b)).toHaveLength(1);
  });

  it('cuerpo roto: 400 DATOS_INVALIDOS', async () => {
    const r = await POST(new Request(`${BASE}/api/acciones`, { method: 'POST', body: '{', headers: { 'content-type': 'application/json', ...MISMO_SITIO } }));
    expect(r.status).toBe(400);
  });

  it('límite: la petición 31 de una IP en la hora recibe 429', async () => {
    // Cuenta solo peticiones con firma válida: un token inválido no consume la cuota (hallazgo 2).
    b.sembrarCaso();
    const valido = { token: b.token('caso', ID_CASO, 'resuelto') };
    for (let i = 0; i < 30; i += 1) expect((await json(valido, '198.51.100.4')).status).toBe(200);
    expect((await json(valido, '198.51.100.4')).status).toBe(429);
    expect((await json(valido, '198.51.100.5')).status).toBe(200);
  });

  it('el token nunca aparece en el registro del servidor', async () => {
    const espias = [vi.spyOn(console, 'error'), vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'info')];
    b.sembrarCaso({ estado: 'listo_para_aprobar', seguimiento: null }); // el dominio rechaza: ruta con error
    const token = b.token('caso', ID_CASO, 'resuelto');
    await json({ token });
    await json({ token: `${token}x` });
    await formulario({ token });
    const escrito = espias.flatMap(e => e.mock.calls.flat().map(String)).join('\n');
    expect(escrito).not.toContain(token.split('.')[0]);
  });
});

describe('POST /api/acciones — solo nuestra página puede confirmar (revisión #74, hallazgo 1)', () => {
  it('formulario simple desde otro sitio con un token válido sustraído: 403, el caso no cambia y el almacén no se toca', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const r = await formulario({ token }, { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' });
    expect(r.status).toBe(403);
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado');
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it.each([
    ['formulario del mismo origen', 'application/x-www-form-urlencoded', { ...MISMO_SITIO }],
    ['text/plain del mismo origen', 'text/plain', { ...MISMO_SITIO }],
    ['JSON con Origin ajeno', 'application/json', { origin: 'https://attacker.example' }],
    ['JSON sin Origin', 'application/json', {}],
    ['JSON con Sec-Fetch-Site cross-site', 'application/json', { origin: BASE, 'sec-fetch-site': 'cross-site' }],
    ['JSON con Sec-Fetch-Site same-site', 'application/json', { origin: BASE, 'sec-fetch-site': 'same-site' }],
    ['JSON con Origin "null"', 'application/json', { origin: 'null' }],
  ])('%s: 403 sin tocar el almacén ni el dominio', async (_, tipo, cabeceras) => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const r = await conCabeceras(tipo === 'application/json' ? JSON.stringify({ token }) : `token=${token}`, { 'content-type': tipo, ...cabeceras });
    expect(r.status).toBe(403);
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado');
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('JSON del mismo origen sin Sec-Fetch-Site (navegador antiguo): se acepta por Origin', async () => {
    b.sembrarCaso();
    const r = await conCabeceras(JSON.stringify({ token: b.token('caso', ID_CASO, 'resuelto') }), { 'content-type': 'application/json; charset=utf-8', origin: BASE });
    expect(r.status).toBe(200);
  });
});

describe('POST /api/acciones — verificar antes de tocar el almacén (hallazgos 2 y 6)', () => {
  it.each([
    ['manipulado', (t: string) => `${t.slice(0, 10)}${t[10] === 'A' ? 'B' : 'A'}${t.slice(11)}`, 400],
    ['truncado', (t: string) => t.slice(0, -4), 400],
    ['con relleno', (t: string) => `${t}==`, 400],
  ])('token %s: %i y ninguna escritura (tampoco el contador por IP)', async (_, cambiar, status) => {
    b.sembrarCaso();
    const r = await json({ token: cambiar(b.token('caso', ID_CASO, 'resuelto')) });
    expect(r.status).toBe(status);
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('token vencido: 410 y ninguna escritura', async () => {
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto', { exp: Math.floor(b.ahora().getTime() / 1000) + 60 });
    b.avanzar(61);
    expect((await json({ token })).status).toBe(410);
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('opción fuera del par: 400 y ninguna escritura', async () => {
    b.sembrarCaso();
    const r = await json({ token: b.token('caso', ID_CASO, 'resuelto'), opcion: 'cancelar' });
    expect(r.status).toBe(400);
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('un cuerpo en stream sin Content-Length se corta al pasar 2048 bytes, sin leerlo entero', async () => {
    let leidos = 0;
    const bloque = new Uint8Array(65_536).fill(0x20);
    const cuerpo = new ReadableStream<Uint8Array>({
      pull(c) {
        if (leidos >= 16) { c.close(); return; }
        leidos += 1;
        c.enqueue(bloque);
      },
    });
    const r = await POST(new Request(`${BASE}/api/acciones`, {
      method: 'POST', body: cuerpo, headers: { 'content-type': 'application/json', ...MISMO_SITIO }, duplex: 'half',
    } as RequestInit));
    expect(r.status).toBe(400);
    expect(leidos).toBeLessThan(16);
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });
});

describe('R9: sin ACTION_TOKEN_SECRET', () => {
  it('404 y nada escrito', async () => {
    delete process.env.ACTION_TOKEN_SECRET;
    reiniciarEnv();
    b.sembrarCaso();
    const r = await json({ token: b.token('caso', ID_CASO, 'resuelto') });
    expect(r.status).toBe(404);
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('un secreto de menos de 32 caracteres tampoco enciende la capacidad', async () => {
    process.env.ACTION_TOKEN_SECRET = 'corto';
    expect((await json({ token: 'x' })).status).toBe(404);
  });
});
