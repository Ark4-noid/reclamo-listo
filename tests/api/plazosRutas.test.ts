// Rutas de C7: /api/plazos/:id, /api/casos/:id/avisos y /api/cron/avisos (R2, R3, R8, R9, EV-71).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AgregadoPlazos } from '@/contracts';
import { casoV2Ejemplo, crearContenedorFalso, type ContenedorFalso } from '@/fakes';
import { reiniciarEnv } from '@/lib/env';
import { GET as leerPlazos } from '@/app/api/plazos/[id]/route';
import { POST as avisos } from '@/app/api/casos/[id]/avisos/route';
import { GET as cron } from '@/app/api/cron/avisos/route';

const BASE = 'http://localhost:3000';
const ID = 'caso_plazos_rutas_00000001';
const SECRETO = 'secreto-de-prueba-c7-no-es-real-0000';
let reloj: Date;
let contenedor: ContenedorFalso;
const ENV_ORIGINAL = { ...process.env };

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const postJson = (ruta: string, cuerpo: string) => new Request(`${BASE}${ruta}`, {
  method: 'POST', body: cuerpo, headers: { 'content-type': 'application/json' },
});

function agregado(): AgregadoPlazos {
  const plazos = casoV2Ejemplo('plazos').plazos.map(p => ({ ...p, vence: '2027-02-11', estado: 'vigente' as const, id: 'reclamo_directo' as const,
    diasHabilesSinFeriados: false, textoFecha: 'Hasta el 11 de febrero de 2027' }));
  return { id: ID, pais: 'MX', tienda: 'Casa Norte', producto: 'Cafetera Aroma 12', monto: 1899, moneda: 'MXN',
    fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', plazos, correo: null, cambiosCorreo: 0, avisos: {},
    venceEn: '2027-02-18T23:59:59.999Z', actualizadoEn: reloj.toISOString() };
}

function entorno(cambios: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(cambios)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  reiniciarEnv();
}

beforeEach(async () => {
  reloj = new Date('2026-12-11T18:00:00.000Z');
  contenedor = crearContenedorFalso({ ahora: () => reloj, correoSilencioso: true, permitidos: ['mariana@example.com'] });
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = contenedor;
  entorno({ PLAZOS: '1', CRON_SECRET: SECRETO, ALLOWED_RECIPIENTS: 'mariana@example.com' });
  await contenedor.servicios.casos.guardarPlazos(agregado(), null);
});

afterEach(() => {
  process.env = { ...ENV_ORIGINAL };
  reiniciarEnv();
  delete (globalThis as { __reclamoListo?: unknown }).__reclamoListo;
});

describe('EV-71: con PLAZOS apagada no existe', () => {
  it('lectura y avisos responden 404', async () => {
    entorno({ PLAZOS: undefined });
    expect((await leerPlazos(new Request(`${BASE}/api/plazos/${ID}`), params(ID))).status).toBe(404);
    expect((await avisos(postJson(`/api/casos/${ID}/avisos`, JSON.stringify({ correo: 'mariana@example.com' })), params(ID))).status).toBe(404);
  });
});

describe('GET /api/plazos/:id', () => {
  it('devuelve la vista sin el correo y no escribe nada (R2)', async () => {
    await contenedor.servicios.casos.guardarPlazos({ ...agregado(), correo: 'mariana@example.com' }, null);
    const antes = await contenedor.servicios.casos.leerPlazos(ID);
    const r = await leerPlazos(new Request(`${BASE}/api/plazos/${ID}`), params(ID));
    expect(r.status).toBe(200);
    const cuerpo = await r.json() as Record<string, unknown>;
    expect(cuerpo).toMatchObject({ id: ID, conCorreo: true, casoVigente: false, avisosActivos: true });
    expect(JSON.stringify(cuerpo)).not.toContain('mariana@example.com');
    expect(await contenedor.servicios.casos.leerPlazos(ID)).toEqual(antes);
  });

  it('noindex y no-referrer en la respuesta y también en el 404', async () => {
    for (const id of [ID, 'no_existe_este_caso_000000']) {
      const r = await leerPlazos(new Request(`${BASE}/api/plazos/${id}`), params(id));
      expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(r.headers.get('referrer-policy')).toBe('no-referrer');
    }
  });

  it('un id inexistente o mal formado es 404', async () => {
    expect((await leerPlazos(new Request(`${BASE}/api/plazos/x`), params('x'))).status).toBe(404);
    expect((await leerPlazos(new Request(`${BASE}/api/plazos/no_existe_este_caso_000000`), params('no_existe_este_caso_000000'))).status).toBe(404);
  });
});

describe('POST /api/casos/:id/avisos', () => {
  it('guarda el correo y responde con los avisos programados', async () => {
    const r = await avisos(postJson(`/api/casos/${ID}/avisos`, JSON.stringify({ correo: 'mariana@example.com' })), params(ID));
    expect(r.status, await r.clone().text()).toBe(200);
    const cuerpo = await r.json() as { avisos: { plazoId: string }[]; conCorreo: boolean };
    expect(cuerpo.conCorreo).toBe(true);
    expect(cuerpo.avisos.map(a => a.plazoId)).toEqual(['reclamo_directo']);
  });

  it('R3: la ruta usa el límite propio de avisos', async () => {
    const acciones: string[] = [];
    contenedor.servicios.limites = { permitir: async (_ip, accion) => { acciones.push(accion); return false; } };
    const r = await avisos(postJson(`/api/casos/${ID}/avisos`, JSON.stringify({ correo: 'mariana@example.com' })), params(ID));
    expect(r.status).toBe(429);
    expect(acciones).toEqual(['avisos']);
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  });

  it('cuerpo de más de 512 bytes o correo inválido: 400', async () => {
    const largo = JSON.stringify({ correo: `${'a'.repeat(600)}@example.com` });
    expect((await avisos(postJson(`/api/casos/${ID}/avisos`, largo), params(ID))).status).toBe(400);
    expect((await avisos(postJson(`/api/casos/${ID}/avisos`, JSON.stringify({ correo: 'no' })), params(ID))).status).toBe(400);
  });
});

describe('GET /api/cron/avisos', () => {
  const pedir = (cabecera?: string) => cron(new Request(`${BASE}/api/cron/avisos`, cabecera ? { headers: { authorization: cabecera } } : {}));

  it('con PLAZOS apagada la tarea no existe: 404, aunque el secreto sea válido', async () => {
    entorno({ PLAZOS: undefined });
    expect((await pedir(`Bearer ${SECRETO}`)).status).toBe(404);
    expect(contenedor.correo.enviados).toHaveLength(0);
  });

  it('R9: sin CRON_SECRET responde 503 y no envía nada', async () => {
    entorno({ CRON_SECRET: undefined });
    expect((await pedir(`Bearer ${SECRETO}`)).status).toBe(503);
    expect(contenedor.correo.enviados).toHaveLength(0);
  });

  it('R2: sin la cabecera correcta responde 401 sin hacer nada', async () => {
    await contenedor.servicios.casos.guardarPlazos({ ...agregado(), correo: 'mariana@example.com' }, reloj);
    expect((await pedir()).status).toBe(401);
    expect((await pedir('Bearer otro-secreto')).status).toBe(401);
    expect(contenedor.correo.enviados).toHaveLength(0);
  });

  it('EV-106: dos llamadas seguidas envían cada aviso una vez, al buzón de prueba', async () => {
    await avisos(postJson(`/api/casos/${ID}/avisos`, JSON.stringify({ correo: 'mariana@example.com' })), params(ID));
    reloj = new Date('2027-01-27T15:00:00.000Z');
    const primera = await pedir(`Bearer ${SECRETO}`);
    expect(await primera.json()).toMatchObject({ enviados: 1 });
    const segunda = await pedir(`Bearer ${SECRETO}`);
    expect(await segunda.json()).toMatchObject({ enviados: 0 });
    expect(contenedor.correo.enviados).toHaveLength(1);
    expect(contenedor.correo.enviados[0]).toMatchObject({ cc: 'mariana@example.com' });
    expect(contenedor.correo.enviados[0]?.texto).toContain('buzón de prueba');
  });
});
