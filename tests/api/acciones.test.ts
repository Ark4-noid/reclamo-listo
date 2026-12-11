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

const json = (cuerpo: unknown, ip = '203.0.113.7') => POST(new Request(`${BASE}/api/acciones`, {
  method: 'POST', body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
}));
const formulario = (campos: Record<string, string>) => POST(new Request(`${BASE}/api/acciones`, {
  method: 'POST', body: new URLSearchParams(campos).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' },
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
    const r = await POST(new Request(`${BASE}/api/acciones`, { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } }));
    expect(r.status).toBe(400);
  });

  it('límite: la petición 31 de una IP en la hora recibe 429', async () => {
    const malo = { token: 'x.y' };
    for (let i = 0; i < 30; i += 1) expect((await json(malo, '198.51.100.4')).status).toBe(400);
    expect((await json(malo, '198.51.100.4')).status).toBe(429);
    expect((await json(malo, '198.51.100.5')).status).toBe(400);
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

describe('POST /api/acciones — formulario sin JavaScript (EV-58)', () => {
  it('303 al caso al confirmar', async () => {
    b.sembrarCaso();
    const r = await formulario({ token: b.token('caso', ID_CASO, 'resuelto'), opcion: 'sin_respuesta' });
    expect(r.status).toBe(303);
    expect(new URL(r.headers.get('location')!).pathname).toBe(`/caso/${ID_CASO}`);
    expect(b.casos.get(ID_CASO)!.estado).toBe('escalado');
  });

  it('303 de vuelta a la página cuando ya estaba decidido, vencido o inválido', async () => {
    b.sembrarCaso();
    await json({ token: b.token('caso', ID_CASO, 'resuelto') });
    const token = b.token('caso', ID_CASO, 'sin_respuesta');
    const r = await formulario({ token });
    expect(r.status).toBe(303);
    expect(new URL(r.headers.get('location')!).pathname).toBe(`/a/${token}`);
    const malo = await formulario({ token: 'no-es-un-token' });
    expect(new URL(malo.headers.get('location')!).pathname).toBe('/a/no-es-un-token');
  });

  it('si el dominio falla, 303 a la página con ?r=error', async () => {
    b.sembrarCaso({ estado: 'listo_para_aprobar', seguimiento: null });
    const token = b.token('caso', ID_CASO, 'resuelto');
    const r = await formulario({ token });
    expect(r.status).toBe(303);
    const destino = new URL(r.headers.get('location')!);
    expect(destino.pathname).toBe(`/a/${token}`);
    expect(destino.searchParams.get('r')).toBe('error');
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
