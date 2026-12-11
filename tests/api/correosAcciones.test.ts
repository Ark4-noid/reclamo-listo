import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `after()` solo funciona dentro de una petición de Next: aquí se ejecuta en segundo plano.
const enSegundoPlano: Promise<unknown>[] = [];
vi.mock('next/server', () => ({
  after: (tarea: () => Promise<unknown>) => { enSegundoPlano.push(tarea()); },
}));

import { CasoConEventos } from '@/contracts';
import type { ContenedorFalso } from '@/fakes';
import { inspeccionarAccion } from '@/lib/accion';
import { obtenerContenedor, reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { POST as crear } from '@/app/api/casos/route';
import { GET as leer } from '@/app/api/casos/[id]/route';
import { POST as procesar } from '@/app/api/casos/[id]/procesar/route';
import { POST as aprobar } from '@/app/api/casos/[id]/aprobar/route';
import { SECRETO } from '../servicios/acciones/banco';

// El envío REAL del aviso (paso 10 del mensajero falso, que usa `planAvisos.correo` como el real):
// los botones salen en el correo programado, y sin ACTION_TOKEN_SECRET el correo queda como antes.
const BASE = 'http://localhost:3000';
const ticket = readFileSync('demo/mx/ticket-coppel.png');
const relato = readFileSync('demo/mx/relato.txt', 'utf8').trim();
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (ruta: string, cuerpo?: unknown) => new Request(`${BASE}${ruta}`, {
  method: 'POST',
  ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' } }),
});

async function enviado(): Promise<string> {
  const datos = new FormData();
  datos.append('nombre', 'Mariana Torres');
  datos.append('correo', 'mariana@example.com');
  datos.append('pais', 'MX');
  datos.append('relato', relato);
  datos.append('boleta', new File([new Uint8Array(ticket)], 'ticket.png', { type: 'image/png' }));
  const creado = await crear(new Request(`${BASE}/api/casos`, { method: 'POST', body: datos }));
  expect(creado.status).toBe(201);
  const { id } = (await creado.json()) as { id: string };
  expect((await procesar(post(`/api/casos/${id}/procesar`), params(id))).status).toBe(202);
  for (let i = 0; i < 2000; i += 1) {
    const r = await leer(new Request(`${BASE}/api/casos/${id}`), params(id));
    const { caso } = CasoConEventos.parse(await r.json());
    if (caso.estado !== 'procesando' && caso.estado !== 'recibido') break;
    await new Promise(res => setTimeout(res, 2));
  }
  expect((await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id))).status).toBe(200);
  return id;
}

const aviso = (id: string) => (obtenerContenedor() as ContenedorFalso).correo.enviados.find(c => c.claveIdempotencia === `aviso:${id}`);

const previo = { ...process.env };
beforeEach(() => {
  process.env.USE_FAKES = '1';
  process.env.ALLOWED_RECIPIENTS = 'mariana@example.com';
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-12T15:00:00.000Z') });
  enSegundoPlano.length = 0;
});
afterEach(async () => {
  await Promise.allSettled(enSegundoPlano);
  vi.useRealTimers();
  process.env = { ...previo };
  reiniciarEnv();
  reiniciarContenedor();
});

describe('correo de seguimiento que sale de verdad', () => {
  it('con ACTION_TOKEN_SECRET lleva «Sí, se resolvió» y «No me han respondido», cada uno con su token', async () => {
    process.env.ACTION_TOKEN_SECRET = SECRETO;
    reiniciarEnv();
    reiniciarContenedor();
    const id = await enviado();
    const correo = aviso(id)!;
    expect(correo).toBeDefined();
    const enlaces = [...correo.texto.matchAll(/\/a\/([A-Za-z0-9_.-]+)/g)].map(m => m[1]!);
    expect(enlaces).toHaveLength(2);
    const acciones = enlaces.map(t => {
      const i = inspeccionarAccion(t, SECRETO);
      return i.estado === 'valido' ? `${i.carga.t}:${i.carga.id}:${i.carga.a}` : i.estado;
    });
    expect(acciones).toEqual([`caso:${id}:resuelto`, `caso:${id}:sin_respuesta`]);
    expect(correo.html).toContain('Sí, se resolvió');
    expect(correo.html).toContain('buzón de prueba');
    expect(correo.texto).toContain(`/caso/${id}`); // el enlace al caso sigue como tercera opción
  });

  it('sin ACTION_TOKEN_SECRET sale sin botones, solo con «Abrir mi reclamo» (R9)', async () => {
    delete process.env.ACTION_TOKEN_SECRET;
    reiniciarEnv();
    reiniciarContenedor();
    const id = await enviado();
    const correo = aviso(id)!;
    expect(correo.texto).not.toContain('/a/');
    expect(correo.html).not.toContain('/a/');
    expect(correo.texto).toContain('Abrir mi reclamo');
  });
});
