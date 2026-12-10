import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `after()` solo funciona dentro de una petición de Next: aquí se ejecuta en segundo plano.
const enSegundoPlano: Promise<unknown>[] = [];
vi.mock('next/server', () => ({
  after: (tarea: () => Promise<unknown>) => { enSegundoPlano.push(tarea()); },
}));

import { AprobarRespuesta, CasoConEventos, RespuestaError, type Caso, type EventoCaso } from '@/contracts';
import { crearContenedorFalso, eventosEjemplo, type ContenedorFalso } from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { POST as crear } from '@/app/api/casos/route';
import { GET as leer } from '@/app/api/casos/[id]/route';
import { POST as procesar } from '@/app/api/casos/[id]/procesar/route';
import { POST as aprobar } from '@/app/api/casos/[id]/aprobar/route';
import { GET as pdf } from '@/app/api/casos/[id]/pdf/route';
import { POST as seguimiento } from '@/app/api/casos/[id]/seguimiento/route';

const BASE = 'http://localhost:3000';
const ticket = readFileSync('demo/mx/ticket-coppel.png');
const relato = readFileSync('demo/mx/relato.txt', 'utf8').trim();

let reloj: Date;
let contenedor: ContenedorFalso;

function instalar(opciones: Parameters<typeof crearContenedorFalso>[0] = {}) {
  contenedor = crearContenedorFalso({ ahora: () => reloj, pausaMs: () => 1, correoSilencioso: true, ...opciones });
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = contenedor;
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (ruta: string, cuerpo?: unknown) => new Request(`${BASE}${ruta}`, {
  method: 'POST',
  ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' } }),
});

function formulario(cambios: Record<string, string | Blob | null> = {}): Request {
  const campos: Record<string, string | Blob | null> = {
    nombre: 'Mariana Torres',
    correo: 'mariana@example.com',
    pais: 'MX',
    relato,
    boleta: new File([new Uint8Array(ticket)], 'ticket.png', { type: 'image/png' }),
    ...cambios,
  };
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) if (valor !== null) datos.append(clave, valor);
  return new Request(`${BASE}/api/casos`, { method: 'POST', body: datos });
}

async function crearCaso(): Promise<string> {
  const r = await crear(formulario());
  expect(r.status).toBe(201);
  return ((await r.json()) as { id: string }).id;
}

async function sondear(id: string, desde = 0) {
  const r = await leer(new Request(`${BASE}/api/casos/${id}?desde=${desde}`), params(id));
  expect(r.status).toBe(200);
  return CasoConEventos.parse(await r.json());
}

async function hastaTerminar(id: string): Promise<{ caso: Caso; eventos: EventoCaso[] }> {
  const eventos: EventoCaso[] = [];
  for (let i = 0; i < 500; i += 1) {
    const lectura = await sondear(id, eventos.at(-1)?.seq ?? 0);
    eventos.push(...lectura.eventos);
    if (lectura.caso.estado !== 'recibido' && lectura.caso.estado !== 'procesando') return { caso: lectura.caso, eventos };
    await new Promise(r => setTimeout(r, 5));
  }
  throw new Error('La corrida no terminó');
}

async function codigoDe(r: Response): Promise<string> {
  return RespuestaError.parse(await r.json()).error.codigo;
}

beforeEach(() => {
  reloj = new Date('2026-12-12T15:00:00.000Z'); // sábado, día de grabación
  enSegundoPlano.length = 0;
  instalar();
});

afterEach(async () => {
  await Promise.allSettled(enSegundoPlano);
  reiniciarContenedor();
  reiniciarEnv();
  delete process.env.MAINTENANCE;
});

describe('flujo completo con servicios falsos', () => {
  it('crear → procesar (202) → sondeo → listo_para_aprobar → aprobar → enviado → seguimiento → escalado', async () => {
    const id = await crearCaso();
    expect(id).toHaveLength(21);
    expect((await sondear(id)).caso).toMatchObject({ estado: 'recibido', corridas: 0, runId: null });

    // Antes de la corrida no hay PDF ni aprobación.
    expect((await pdf(new Request(`${BASE}/api/casos/${id}/pdf`), params(id))).status).toBe(409);
    expect(await codigoDe(await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id)))).toBe('ESTADO_INVALIDO');

    const inicio = await procesar(post(`/api/casos/${id}/procesar`), params(id));
    expect(inicio.status).toBe(202);
    const { runId } = (await inicio.json()) as { runId: string };

    // El sondeo ve la secuencia de ejemplo, en orden y sin saltos.
    const { caso: listo, eventos } = await hastaTerminar(id);
    expect(eventos.map(e => e.seq)).toEqual(eventos.map((_, i) => i + 1));
    expect(eventos.map(e => e.tipo)).toEqual(eventosEjemplo().map(e => e.tipo));
    expect(eventos.every(e => e.runId === runId)).toBe(true);
    expect(eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'derechos')).toMatchObject({
      datos: [{ valor: 'arts. 82, 92 y 93 LFPC' }, { valor: '23 ene 2027' }, { valor: '42 días' }],
    });
    expect(listo).toMatchObject({
      estado: 'listo_para_aprobar', runId, corridas: 1, tieneAudio: false,
      hechos: { tienda: 'Coppel', precio: 8999 },
      derecho: { escenario: 'dentro_de_plazo', fechaLimite: '2027-01-23', diasRestantes: 42 },
      canal: { correo: 'atencion@coppel.com' },
      carta: { version: 1 },
      escalamiento: { via: 'concilianet' },
    });
    expect(contenedor.correo.enviados).toHaveLength(0); // nada sale antes de aprobar

    // PDF disponible desde listo_para_aprobar.
    const archivo = await pdf(new Request(`${BASE}/api/casos/${id}/pdf`), params(id));
    expect(archivo.status).toBe(200);
    expect(archivo.headers.get('content-type')).toBe('application/pdf');
    expect(archivo.headers.get('content-disposition')).toBe('inline; filename="reclamo-coppel.pdf"');
    expect(Buffer.from(await archivo.arrayBuffer()).subarray(0, 5).toString()).toBe('%PDF-');

    // Versión de carta distinta → 409.
    const otraVersion = await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 2 }), params(id));
    expect(otraVersion.status).toBe(409);

    const aprobacion = await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id));
    expect(aprobacion.status).toBe(200);
    const primera = AprobarRespuesta.parse(await aprobacion.json());
    expect(primera.pasos.map(p => [p.paso, p.ok])).toEqual([['pdf', true], ['correo', true], ['seguimiento', true]]);
    expect(primera.caso).toMatchObject({
      estado: 'enviado',
      envio: { modo: 'demo', para: 'buzon-demo@reclamolisto.test', cartaVersion: 1, correo: { estado: 'hecho', clave: `correo:${id}:v1` } },
      seguimiento: { programadoPara: '2026-12-18T15:00:00.000Z', respuesta: 'pendiente', aviso: { estado: 'hecho', clave: `aviso:${id}` } },
    });
    const [carta, aviso] = contenedor.correo.enviados;
    expect(carta).toMatchObject({ para: 'buzon-demo@reclamolisto.test', responderA: 'mariana@example.com' });
    expect(carta?.adjuntos?.map(a => a.nombre)).toEqual(['reclamo.pdf', 'ticket.jpg']);
    expect(aviso?.programarPara?.toISOString()).toBe('2026-12-18T15:00:00.000Z');

    // Aprobar dos veces devuelve lo mismo y no envía nada más.
    const repetida = await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id));
    expect(repetida.status).toBe(200);
    expect(AprobarRespuesta.parse(await repetida.json())).toEqual(primera);
    expect(contenedor.correo.enviados).toHaveLength(2);

    // Procesar un caso ya listo no inicia nada.
    const tarde = await procesar(post(`/api/casos/${id}/procesar`), params(id));
    expect(tarde.status).toBe(200);
    expect(await tarde.json()).toEqual({ runId });

    // Llega la fecha: la lectura aplica la transición perezosa.
    expect((await sondear(id)).caso.estado).toBe('enviado');
    reloj = new Date('2026-12-18T15:00:01.000Z');
    const lectura = await sondear(id);
    expect(lectura.caso.estado).toBe('toca_seguimiento');
    expect(lectura.ahora).toBe('2026-12-18T15:00:01.000Z');

    // «No me han respondido» → escalado. Repetir devuelve el caso tal cual.
    const respuesta = await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'sin_respuesta' }), params(id));
    expect(respuesta.status).toBe(200);
    const { caso: escalado } = (await respuesta.json()) as { caso: Caso };
    expect(escalado).toMatchObject({ estado: 'escalado', seguimiento: { respuesta: 'sin_respuesta' } });
    expect(escalado.escalamiento?.texto).toContain('[TU DOMICILIO]');
    const otraVez = await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'sin_respuesta' }), params(id));
    expect(((await otraVez.json()) as { caso: Caso }).caso).toEqual(escalado);
    const cambio = await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'resuelto' }), params(id));
    expect(cambio.status).toBe(409);
  });

  it('doble procesar devuelve el mismo runId y una sola corrida', async () => {
    const id = await crearCaso();
    const [a, b] = await Promise.all([
      procesar(post(`/api/casos/${id}/procesar`), params(id)),
      procesar(post(`/api/casos/${id}/procesar`), params(id)),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 202]);
    const [ra, rb] = [(await a.json()) as { runId: string }, (await b.json()) as { runId: string }];
    expect(ra.runId).toBe(rb.runId);
    expect(enSegundoPlano).toHaveLength(1);
    const { caso } = await hastaTerminar(id);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, runId: ra.runId });
  });

  it('doble aprobación simultánea: un solo correo', async () => {
    const id = await crearCaso();
    await procesar(post(`/api/casos/${id}/procesar`), params(id));
    await hastaTerminar(id);
    const respuestas = await Promise.all([1, 2].map(() => aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id))));
    const estados = respuestas.map(r => r.status).sort();
    expect(estados[0]).toBe(200);
    expect([200, 409]).toContain(estados[1]);
    expect(contenedor.correo.enviados.filter(c => c.adjuntos?.length)).toHaveLength(1);
  });

  it('marcar resuelto antes de la fecha cancela el aviso', async () => {
    const id = await crearCaso();
    await procesar(post(`/api/casos/${id}/procesar`), params(id));
    await hastaTerminar(id);
    await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id));
    const r = await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'resuelto' }), params(id));
    expect(((await r.json()) as { caso: Caso }).caso).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: { estado: 'cancelado' } } });
    expect(contenedor.correo.enviados[1]?.cancelado).toBe(true);
  });

  it('FOLLOWUP_SECONDS reemplaza los 5 días hábiles', async () => {
    instalar({ segundosSeguimiento: 60 });
    const id = await crearCaso();
    await procesar(post(`/api/casos/${id}/procesar`), params(id));
    await hastaTerminar(id);
    const r = await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id));
    expect(AprobarRespuesta.parse(await r.json()).caso.seguimiento?.programadoPara).toBe('2026-12-12T15:01:00.000Z');
  });

  it('si el orquestador lanza, el caso queda en error y se puede reintentar hasta 3 corridas', async () => {
    instalar();
    contenedor.procesarCaso = async () => { throw new Error('se cayó'); };
    const id = await crearCaso();
    for (let corrida = 1; corrida <= 3; corrida += 1) {
      expect((await procesar(post(`/api/casos/${id}/procesar`), params(id))).status).toBe(202);
      const { caso, eventos } = await hastaTerminar(id);
      expect(caso).toMatchObject({ estado: 'error', corridas: corrida, error: { codigo: 'ERROR_INTERNO' } });
      expect(eventos.map(e => e.tipo)).toEqual(['caso.error']);
    }
    const cuarta = await procesar(post(`/api/casos/${id}/procesar`), params(id));
    expect(cuarta.status).toBe(409);
    expect(await codigoDe(cuarta)).toBe('SIN_REINTENTOS');
  });
});

describe('errores con la forma acordada', () => {
  it('404 CASO_NO_EXISTE en todas las rutas del caso', async () => {
    const id = 'no-existe';
    const respuestas = await Promise.all([
      leer(new Request(`${BASE}/api/casos/${id}`), params(id)),
      procesar(post(`/api/casos/${id}/procesar`), params(id)),
      aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id)),
      pdf(new Request(`${BASE}/api/casos/${id}/pdf`), params(id)),
      seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'resuelto' }), params(id)),
    ]);
    for (const r of respuestas) {
      expect(r.status).toBe(404);
      expect(RespuestaError.parse(await r.json()).error).toEqual({ codigo: 'CASO_NO_EXISTE', mensaje: 'No encontramos este reclamo.' });
    }
  });

  it('400 DATOS_INVALIDOS al crear', async () => {
    const invalidos = [
      formulario({ nombre: 'M' }),
      formulario({ correo: 'no-es-correo' }),
      formulario({ relato: 'muy corto' }),
      formulario({ relato: null }),
      formulario({ boleta: null }),
      formulario({ pais: 'CL' }), // todavía no está activo
      formulario({ pais: 'AR' }),
      formulario({ boleta: new File(['x'], 'ticket.pdf', { type: 'application/pdf' }) }),
      new Request(`${BASE}/api/casos`, { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } }),
    ];
    for (const peticion of invalidos) {
      const r = await crear(peticion);
      expect(r.status).toBe(400);
      expect(await codigoDe(r)).toBe('DATOS_INVALIDOS');
    }
  });

  it('413 ARCHIVO_GRANDE', async () => {
    const grande = new File([new Uint8Array(1_000_001)], 'ticket.jpg', { type: 'image/jpeg' });
    const r = await crear(formulario({ boleta: grande }));
    expect(r.status).toBe(413);
    expect(await codigoDe(r)).toBe('ARCHIVO_GRANDE');
  });

  it('acepta audio sin relato escrito', async () => {
    const audio = new File([new Uint8Array(2000)], 'nota.webm', { type: 'audio/webm;codecs=opus' });
    const r = await crear(formulario({ relato: null, audio }));
    expect(r.status).toBe(201);
    const { id } = (await r.json()) as { id: string };
    expect((await sondear(id)).caso).toMatchObject({ tieneAudio: true, relatoEscrito: null });
  });

  it('400 con cuerpo o parámetros inválidos', async () => {
    const id = await crearCaso();
    expect((await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 'uno' }), params(id))).status).toBe(400);
    expect((await aprobar(post(`/api/casos/${id}/aprobar`), params(id))).status).toBe(400);
    expect((await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'quizas' }), params(id))).status).toBe(400);
    expect((await leer(new Request(`${BASE}/api/casos/${id}?desde=abc`), params(id))).status).toBe(400);
    expect((await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'resuelto' }), params(id))).status).toBe(409);
  });

  it('429 LIMITE_ALCANZADO', async () => {
    contenedor.servicios.limites = { permitir: async () => false };
    const r = await crear(formulario());
    expect(r.status).toBe(429);
    expect(await codigoDe(r)).toBe('LIMITE_ALCANZADO');
  });

  it('con MAINTENANCE=1 las rutas que escriben responden 503 y las lecturas siguen', async () => {
    const id = await crearCaso();
    process.env.MAINTENANCE = '1';
    for (const r of [
      await crear(formulario()),
      await procesar(post(`/api/casos/${id}/procesar`), params(id)),
      await aprobar(post(`/api/casos/${id}/aprobar`, { cartaVersion: 1 }), params(id)),
      await seguimiento(post(`/api/casos/${id}/seguimiento`, { respuesta: 'resuelto' }), params(id)),
    ]) {
      expect(r.status).toBe(503);
      expect(await codigoDe(r)).toBe('EN_MANTENIMIENTO');
    }
    expect((await leer(new Request(`${BASE}/api/casos/${id}`), params(id))).status).toBe(200);
  });
});
