import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `after()` solo funciona dentro de una petición de Next: aquí se ejecuta en segundo plano.
const enSegundoPlano: Promise<unknown>[] = [];
vi.mock('next/server', () => ({
  after: (tarea: () => Promise<unknown>) => { enSegundoPlano.push(tarea()); },
}));

import { AprobarRespuesta, CasoConEventos } from '@/contracts';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { DIAS_HABILES_SEGUIMIENTO, instanteSeguimiento } from '@/lib/fechas';
import { POST as crear } from '@/app/api/casos/route';
import { GET as leer } from '@/app/api/casos/[id]/route';
import { POST as procesar } from '@/app/api/casos/[id]/procesar/route';
import { POST as aprobar } from '@/app/api/casos/[id]/aprobar/route';

// El contenedor se arma desde el entorno, como en producción: FOLLOWUP_SECONDS llega igual
// al Mensajero (que programa el aviso) y a la ruta de lectura (que lo anuncia).
const BASE = 'http://localhost:3000';
const ticket = readFileSync('demo/mx/ticket-coppel.png');
const relato = readFileSync('demo/mx/relato.txt', 'utf8').trim();
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (ruta: string, cuerpo?: unknown) => new Request(`${BASE}${ruta}`, {
  method: 'POST',
  ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' } }),
});

async function sondear(id: string) {
  const r = await leer(new Request(`${BASE}/api/casos/${id}`), params(id));
  expect(r.status).toBe(200);
  return CasoConEventos.parse(await r.json());
}

/** Crea y procesa un caso; devuelve cada lectura hasta que la corrida termina. */
async function hastaListo(): Promise<{ id: string; lecturas: CasoConEventos[] }> {
  const datos = new FormData();
  datos.append('nombre', 'Mariana Torres');
  datos.append('correo', 'mariana@example.com');
  datos.append('pais', 'MX');
  datos.append('relato', relato);
  datos.append('boleta', new File([new Uint8Array(ticket)], 'ticket.png', { type: 'image/png' }));
  const creado = await crear(new Request(`${BASE}/api/casos`, { method: 'POST', body: datos }));
  expect(creado.status).toBe(201);
  const { id } = (await creado.json()) as { id: string };

  const lecturas = [await sondear(id)];
  expect((await procesar(post(`/api/casos/${id}/procesar`), params(id))).status).toBe(202);
  for (let i = 0; i < 2000; i += 1) {
    const lectura = await sondear(id);
    lecturas.push(lectura);
    if (lectura.caso.estado !== 'procesando') return { id, lecturas };
    await new Promise(r => setTimeout(r, 2));
  }
  throw new Error('la corrida no terminó');
}

function arrancar(segundos?: number) {
  if (segundos === undefined) delete process.env.FOLLOWUP_SECONDS;
  else process.env.FOLLOWUP_SECONDS = String(segundos);
  reiniciarEnv();
  reiniciarContenedor();
}

const previo = { ...process.env };
beforeEach(() => {
  process.env.USE_FAKES = '1';
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-12T15:00:00.000Z') }); // sábado
  enSegundoPlano.length = 0;
});
afterEach(async () => {
  await Promise.allSettled(enSegundoPlano);
  vi.useRealTimers();
  process.env.USE_FAKES = previo.USE_FAKES;
  if (previo.FOLLOWUP_SECONDS === undefined) delete process.env.FOLLOWUP_SECONDS;
  else process.env.FOLLOWUP_SECONDS = previo.FOLLOWUP_SECONDS;
  reiniciarEnv();
  reiniciarContenedor();
});

describe('GET /api/casos/:id · seguimientoPrevisto', () => {
  it.each([
    { variante: '5 días hábiles', segundos: undefined, esperado: '2026-12-18T15:00:00.000Z' }, // sábado → viernes siguiente
    { variante: 'FOLLOWUP_SECONDS=60', segundos: 60, esperado: '2026-12-12T15:01:00.000Z' },
  ])('$variante: anuncia en listo_para_aprobar la misma fecha con la que aprobarYEnviar programa el aviso', async ({ segundos, esperado }) => {
    arrancar(segundos);
    const { id, lecturas } = await hastaListo();

    // Antes de estar lista (borrador, procesando) no hay fecha que anunciar.
    const antes = lecturas.filter(l => l.caso.estado !== 'listo_para_aprobar');
    expect(antes.length).toBeGreaterThan(0);
    expect(antes.every(l => l.seguimientoPrevisto === null)).toBe(true);

    const lista = lecturas.at(-1)!;
    expect(lista.caso.estado).toBe('listo_para_aprobar');
    expect(lista.ahora).toBe('2026-12-12T15:00:00.000Z');
    expect(lista.seguimientoPrevisto).toBe(esperado);

    // Al aprobar en ese mismo instante, el aviso queda programado exactamente para esa fecha.
    const r = await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id));
    expect(r.status).toBe(200);
    const { caso } = AprobarRespuesta.parse(await r.json());
    expect(caso.estado).toBe('enviado');
    expect(caso.seguimiento?.programadoPara).toBe(esperado);

    // Ya enviada, la fecha real está en caso.seguimiento: el campo vuelve a null.
    const despues = await sondear(id);
    expect(despues.caso.estado).toBe('enviado');
    expect(despues.seguimientoPrevisto).toBeNull();
  });

  it('si se aprueba más tarde, la fecha se recalcula con la hora de la lectura', async () => {
    arrancar();
    const { id } = await hastaListo();
    vi.setSystemTime(new Date('2026-12-14T16:30:00.000Z')); // lunes
    expect((await sondear(id)).seguimientoPrevisto).toBe('2026-12-21T16:30:00.000Z'); // lunes siguiente
  });

  it('la regla: días hábiles sin fines de semana, o ahora + segundos', () => {
    expect(DIAS_HABILES_SEGUIMIENTO).toBe(5);
    const iso = (d: Date) => d.toISOString();
    expect(iso(instanteSeguimiento(new Date('2026-12-16T15:00:00.000Z'), 'MX'))).toBe('2026-12-23T15:00:00.000Z'); // miércoles → miércoles
    expect(iso(instanteSeguimiento(new Date('2026-12-13T15:00:00.000Z'), 'MX'))).toBe('2026-12-18T15:00:00.000Z'); // domingo → viernes
    expect(iso(instanteSeguimiento(new Date('2026-12-16T15:00:00.000Z'), 'CL', 60))).toBe('2026-12-16T15:01:00.000Z');
    expect(iso(instanteSeguimiento(new Date('2026-12-16T15:00:00.000Z'), 'CL', 0))).toBe('2026-12-23T15:00:00.000Z'); // 0 no acorta
  });
});
