import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const tareas: (() => Promise<unknown>)[] = [];
vi.mock('next/server', () => ({ after: (tarea: () => Promise<unknown>) => { tareas.push(tarea); } }));

import {
  AprobarRespuesta, CrearEntradaRespuesta, IniciarEntradaRespuesta, RespuestaError,
  type Contenedor, type ModuloSuscripciones,
} from '@/contracts';
import {
  casoV2Ejemplo, crearContenedorFalso, crearOrquestadorSuscripcionFalso, RELATO_EJEMPLO, type ContenedorFalso,
} from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { crearAlmacenMemoria, crearLimitesRedis, crearMensajero, crearRepositorioIndiceCorreo, crearRepositorioRedis, huellaCorreo } from '@/services';
import { crearMensajeroSuscripciones, crearRepositorioSuscripciones } from '@/services/suscripciones';
import { obtenerEntradas, reiniciarEntradas } from '@/services/entradas/runtime';
import { POST as crear } from '@/app/api/entradas/route';
import { POST as iniciar } from '@/app/api/entradas/[id]/iniciar/route';
import { POST as contacto } from '@/app/api/suscripciones/[id]/contacto/route';
import { POST as datos } from '@/app/api/casos/[id]/datos/route';
import { POST as aprobar } from '@/app/api/casos/[id]/aprobar/route';
import { POST as procesarAnterior } from '@/app/api/casos/[id]/procesar/route';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { moduloMinimo } from '../fixtures/moduloMinimo';

const modulosOriginales = ['plazos', 'retracto', 'vuelo', 'cobro'].map(tipo => obtenerModuloTipo(tipo as 'plazos' | 'retracto' | 'vuelo' | 'cobro'));

function registrarModulosPrueba() {
  for (const original of modulosOriginales) registrarModuloTipo({
    ...moduloDefecto, tipo: original.tipo, datosFaltantes: original.datosFaltantes, validarCarta: () => [],
    procesar: async () => {
      const e = casoV2Ejemplo(original.tipo);
      return { estado: original.tipo === 'plazos' ? 'plazos_guardados' : 'listo_para_aprobar', cambios: {
        relato: e.relato, boleta: e.boleta, hechos: e.hechos, derecho: e.derecho, normas: e.normas,
        canal: e.canal, carta: e.carta, revision: e.revision, escalamiento: e.escalamiento,
        plazos: e.plazos, vuelo: e.vuelo, cobro: e.cobro,
      } };
    },
  });
}

const BASE = 'http://localhost:3000';
const BUZON = 'buzon-demo@reclamolisto.test';
const PERSONA = { nombre: 'Persona Demo', correo: 'persona@example.com' };
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3]);
const params = (id: string) => ({ params: Promise.resolve({ id }) });
let reloj: Date;
let falso: ContenedorFalso;
let contenedor: Contenedor;
let modulo: ModuloSuscripciones;
let almacen: ReturnType<typeof crearAlmacenMemoria>;

function instalar() {
  reiniciarContenedor(); reiniciarEnv(); reiniciarEntradas();
  falso = crearContenedorFalso({ ahora: () => reloj, pausaMs: () => 0, correoSilencioso: true, buzonDemo: BUZON });
  almacen = crearAlmacenMemoria(() => reloj);
  falso.servicios.indiceCorreo = crearRepositorioIndiceCorreo(almacen, { pepper: process.env.CORREO_PEPPER, ahora: () => reloj });
  falso.servicios.casos = crearRepositorioRedis(almacen, { ahora: () => reloj });
  falso.aprobarYEnviar = crearMensajero({ buzonDemo: BUZON, permitidos: [], urlBase: BASE }).aprobarYEnviar;
  modulo = {
    servicios: { suscripciones: crearRepositorioSuscripciones(almacen, { ahora: () => reloj }),
      correo: falso.correo, limites: crearLimitesRedis(almacen, { prefijo: 'sus:', limiteDiario: 30, ahora: () => reloj }), ahora: () => reloj,
      indiceCorreo: falso.servicios.indiceCorreo },
    procesar: crearOrquestadorSuscripcionFalso({ pausaMs: () => 0 }),
    ...crearMensajeroSuscripciones({ buzonDemo: BUZON, permitidos: [], urlBase: BASE }),
  };
  contenedor = { ...falso, ...(process.env.SUSCRIPCIONES === '1' ? { suscripciones: modulo } : {}) };
  (globalThis as { __reclamoListo?: Contenedor }).__reclamoListo = contenedor;
}

function multipart(ruta: string, campos: Record<string, string | File> = {}, headers: HeadersInit = {}) {
  const body = new FormData();
  for (const [clave, valor] of Object.entries(campos)) body.append(clave, valor);
  return new Request(`${BASE}${ruta}`, { method: 'POST', body, headers });
}
const foto = (nombre = 'ticket-tienda-centro.png', mime = 'image/png', bytes = PNG) => new File([new Uint8Array(bytes)], nombre, { type: mime });
const json = (ruta: string, body: unknown) => new Request(`${BASE}${ruta}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
const codigo = async (r: Response) => RespuestaError.parse(await r.json()).error.codigo;
const subir = (nombre?: string, extras: Record<string, string> = {}, headers: HeadersInit = {}) => crear(multipart('/api/entradas', { foto: foto(nombre), ...extras }, headers));

async function entrada(nombre?: string): Promise<string> {
  const r = await subir(nombre);
  expect(r.status).toBe(201);
  return CrearEntradaRespuesta.parse(await r.json()).id;
}
const empezar = (id: string, campos: Record<string, string | File> = { relato: RELATO_EJEMPLO }) =>
  iniciar(multipart(`/api/entradas/${id}/iniciar`, campos), params(id));
async function asentar() { while (tareas.length) await Promise.all(tareas.splice(0).map(t => t())); }

beforeEach(() => {
  vi.stubEnv('ENTRADA_UNICA', '1');
  vi.stubEnv('SUSCRIPCIONES', '0'); vi.stubEnv('PLAZOS', '0'); vi.stubEnv('VUELOS', '0'); vi.stubEnv('COBROS', '0');
  vi.stubEnv('VERCEL', ''); vi.stubEnv('CORREO_PEPPER', ''); vi.stubEnv('PAISES_HABILITADOS', 'MX');
  vi.stubEnv('DEMO_INBOX', BUZON); vi.stubEnv('DAILY_CASE_LIMIT', '150');
  reloj = new Date('2026-12-12T15:00:00.000Z'); tareas.length = 0; registrarModulosPrueba(); instalar();
});
afterEach(async () => {
  await asentar(); modulosOriginales.forEach(registrarModuloTipo); reiniciarContenedor(); reiniciarEnv(); reiniciarEntradas(); vi.unstubAllEnvs(); vi.restoreAllMocks();
});

describe('entrada única: rutas y clasificación', () => {
  it('EV-15: todas las rutas nuevas responden 404 antes de leer cuerpo o crear servicios', async () => {
    vi.stubEnv('ENTRADA_UNICA', '0'); vi.stubEnv('MAINTENANCE', '1');
    const respuestas = await Promise.all([
      subir(), empezar('inexistente'), contacto(json('/contacto', {}), params('x')), datos(json('/datos', {}), params('x')),
    ]);
    expect(respuestas.map(r => r.status)).toEqual([404, 404, 404, 404]);
    expect(almacen.claves()).toEqual([]);
  });

  it('EV-03: clasifica el ticket con el falso C0 y guarda la imagen solo una hora', async () => {
    const r = await subir();
    expect(r.status).toBe(201);
    const respuesta = CrearEntradaRespuesta.parse(await r.json());
    expect(respuesta.clasificacion).toMatchObject({ tipo: 'boleta', confianza: 0.98, pais: 'MX', paisOrigen: 'documento' });
    const runtime = obtenerEntradas();
    expect((await runtime.repo.leer(respuesta.id)).foto.mime).toBe('image/png');
    reloj = new Date(reloj.getTime() + 3_600_000);
    expect(await runtime.almacen.get(`entrada:${respuesta.id}`)).toBeNull();
    const vencida = await empezar(respuesta.id);
    expect(vencida.status).toBe(410); expect(await codigo(vencida)).toBe('ENTRADA_VENCIDA');
  });

  it('EV-08: las clasificaciones de caminos apagados son otro', async () => {
    for (const nombre of ['cine-demo.png', 'pase-abordar.png', 'estado-cuenta.png', 'paisaje.png']) {
      const r = await subir(nombre);
      expect(CrearEntradaRespuesta.parse(await r.json()).clasificacion).toMatchObject({ tipo: 'otro', confianza: 0 });
    }
  });

  it('rechaza formato, ausencia, archivo vacío y tamaño antes de clasificar', async () => {
    const clasificar = vi.spyOn(contenedor, 'clasificarDocumento');
    expect((await crear(multipart('/api/entradas'))).status).toBe(400);
    expect((await crear(multipart('/api/entradas', { foto: foto('foto.heic', 'image/heic') }))).status).toBe(400);
    expect((await crear(multipart('/api/entradas', { foto: foto('foto.png', 'image/png', new Uint8Array()) }))).status).toBe(400);
    expect((await crear(multipart('/api/entradas', { foto: foto('foto.png', 'image/png', new Uint8Array(1_000_001)) }))).status).toBe(413);
    expect(clasificar).not.toHaveBeenCalled();
  });

  it('rechaza PDF/HTML/ZIP declarados como PNG y firmas que no coinciden, sin llamar al Lector', async () => {
    const clasificar = vi.spyOn(contenedor, 'clasificarDocumento');
    for (const contenido of ['%PDF-1.7', '<html>documento</html>', 'PK\u0003\u0004archivo']) {
      const r = await crear(multipart('/api/entradas', { foto: foto('ticket.png', 'image/png', new TextEncoder().encode(contenido)) }));
      expect(r.status).toBe(400); expect(await codigo(r)).toBe('DATOS_INVALIDOS');
    }
    expect((await crear(multipart('/api/entradas', { foto: foto('ticket.jpg', 'image/jpeg') }))).status).toBe(400);
    expect(clasificar).not.toHaveBeenCalled();
  });

  it('corta el cuerpo a 1 MB más 16 KB antes de intentar leerlo', async () => {
    const r = multipart('/api/entradas', { foto: foto() }, { 'content-length': String(1_000_000 + 16_385) });
    const leer = vi.spyOn(r.body!, 'getReader');
    expect((await crear(r)).status).toBe(413); expect(leer).not.toHaveBeenCalled();
  });

  it('descarta una zona inválida y conserva una zona IANA válida', async () => {
    const clasificar = vi.spyOn(contenedor, 'clasificarDocumento');
    expect((await subir(undefined, { zonaHoraria: 'zona-inventada' })).status).toBe(201);
    expect(clasificar.mock.calls[0]?.[0].zonaHoraria).toBeUndefined();
    expect((await subir(undefined, { zonaHoraria: 'America/Santiago' })).status).toBe(201);
    expect(clasificar.mock.calls[1]?.[0].zonaHoraria).toBe('America/Santiago');
  });

  it('limita a 20 por hora aunque el cliente cambie x-forwarded-for y x-real-ip', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await subir(undefined, {}, { 'x-forwarded-for': `192.0.2.${i}`, 'x-real-ip': `198.51.100.${i}` })).status).toBe(201);
    }
    expect((await subir(undefined, {}, { 'x-forwarded-for': '203.0.113.42' })).status).toBe(429);
    reloj = new Date(reloj.getTime() + 3_600_000);
    expect((await subir()).status).toBe(201);
  });

  it('usa la IP que fija Vercel y el presupuesto diario existente', async () => {
    vi.stubEnv('VERCEL', '1'); vi.stubEnv('DAILY_CASE_LIMIT', '2'); instalar();
    expect((await subir(undefined, {}, { 'x-vercel-forwarded-for': '192.0.2.1' })).status).toBe(201);
    expect((await subir(undefined, {}, { 'x-vercel-forwarded-for': '192.0.2.2' })).status).toBe(201);
    expect((await subir(undefined, {}, { 'x-vercel-forwarded-for': '192.0.2.3' })).status).toBe(429);
    const claves = (obtenerEntradas().almacen as ReturnType<typeof crearAlmacenMemoria>).claves();
    expect(claves.some(k => k.includes('ip:192.0.2.1:'))).toBe(true);
    expect(claves.some(k => k.startsWith('limite:dia:'))).toBe(true);
  });
});

describe('iniciar: certeza, relato, país e idempotencia', () => {
  it('EV-09: dos llamadas simultáneas crean un solo caso y una corrida', async () => {
    const id = await entrada();
    const crearCaso = vi.spyOn(contenedor.servicios.casos, 'crear');
    const respuestas = await Promise.all([empezar(id), empezar(id)]);
    expect(respuestas.map(r => r.status).sort()).toEqual([200, 201]);
    const destinos = await Promise.all(respuestas.map(async r => IniciarEntradaRespuesta.parse(await r.json())));
    expect(destinos[0]).toEqual(destinos[1]); expect(tareas).toHaveLength(1);
    const llamadas = crearCaso.mock.calls.length;
    expect(almacen.claves().filter(k => /^caso:[A-Za-z0-9_-]{21}$/.test(k))).toHaveLength(1);
    expect(crearCaso.mock.calls.every(([, opciones]) => opciones?.claveIdempotencia === `entrada:${id}`)).toBe(true);
    expect(await contenedor.servicios.casos.leer(destinos[0]!.id)).toMatchObject({ persona: null, pais: 'MX', tipo: 'defecto', corridas: 1 });
    expect(await obtenerEntradas().almacen.get(`entrada:${id}`)).toBeNull();
    await asentar();
    reloj = new Date(reloj.getTime() + 3_600_001);
    const repetida = await empezar(id, { tipoElegido: 'pase_abordar' });
    expect(repetida.status).toBe(200); expect(await repetida.json()).toEqual(destinos[0]);
    expect(crearCaso).toHaveBeenCalledTimes(llamadas);
  });

  it('EV-130: no inicia con baja confianza; una elección manual confirma el tipo', async () => {
    contenedor.clasificarDocumento = async () => ({ tipo: 'boleta', confianza: 0.5, pais: 'MX', paisOrigen: 'documento', senales: [], resumen: 'Ticket' });
    const id = await entrada();
    const pendiente = await empezar(id);
    expect(pendiente.status).toBe(422); expect(await pendiente.json()).toMatchObject({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Confirma qué documento es.' } });
    expect(tareas).toHaveLength(0);
    expect((await empezar(id, { relato: RELATO_EJEMPLO, tipoElegido: 'boleta' })).status).toBe(201);
  });

  it('EV-132: forzar un tipo o modo apagado devuelve 409 y no crea registros', async () => {
    const id = await entrada();
    const crearCaso = vi.spyOn(contenedor.servicios.casos, 'crear');
    const elecciones: Record<string, string>[] = [{ tipoElegido: 'pase_abordar' }, { tipoElegido: 'suscripcion' }, { tipoElegido: 'estado_cuenta' }, { modo: 'plazos' }];
    for (const campos of elecciones) {
      const r = await empezar(id, { relato: RELATO_EJEMPLO, ...campos });
      expect(r.status).toBe(409); expect(await codigo(r)).toBe('CAMINO_NO_DISPONIBLE');
    }
    expect(crearCaso).not.toHaveBeenCalled();
  });

  it('EV-133: documento chileno no inicia con MX como único país habilitado', async () => {
    contenedor.clasificarDocumento = async () => ({ tipo: 'boleta', confianza: 1, pais: 'CL', paisOrigen: 'documento', senales: ['Moneda CLP'], resumen: 'Boleta' });
    const id = await entrada();
    expect((await empezar(id)).status).toBe(409); expect(tareas).toHaveLength(0);
  });

  it('acepta corregir el país detectado sin habilitar un país apagado', async () => {
    contenedor.clasificarDocumento = async () => ({ tipo: 'boleta', confianza: 1, pais: 'CL', paisOrigen: 'documento', senales: ['Moneda CLP'], resumen: 'Boleta' });
    const id = await entrada();
    const r = await empezar(id, { relato: RELATO_EJEMPLO, pais: 'MX' });
    expect(r.status).toBe(201);
    const destino = IniciarEntradaRespuesta.parse(await r.json());
    expect(await contenedor.servicios.casos.leer(destino.id)).toMatchObject({ pais: 'MX' });
    const otro = await entrada();
    expect((await empezar(otro, { relato: RELATO_EJEMPLO, pais: 'CL' })).status).toBe(409);
  });

  it('recupera una caída después de crear el destino y conserva los datos del primer inicio', async () => {
    const id = await entrada(); const runtime = obtenerEntradas();
    const set = runtime.almacen.set.bind(runtime.almacen);
    let fallar = true;
    vi.spyOn(runtime.almacen, 'set').mockImplementation(async (clave, valor, opciones) => {
      if (clave === `entrada-resultado:${id}` && fallar) { fallar = false; throw new Error('Proceso interrumpido'); }
      return set(clave, valor, opciones);
    });
    expect((await empezar(id)).status).toBe(500);
    const claves = almacen.claves().filter(k => /^caso:[A-Za-z0-9_-]{21}$/.test(k));
    expect(claves).toHaveLength(1); expect(tareas).toHaveLength(0);
    const original = await contenedor.servicios.casos.leer(claves[0]!.slice(5));
    const r = await empezar(id, { relato: 'Quiero escribir un relato distinto al del primer inicio.' });
    expect(r.status).toBe(200);
    expect(IniciarEntradaRespuesta.parse(await r.json()).id).toBe(original!.id);
    expect((await contenedor.servicios.casos.leer(original!.id))!.relatoEscrito).toBe(RELATO_EJEMPLO);
    expect(almacen.claves().filter(k => /^caso:[A-Za-z0-9_-]{21}$/.test(k))).toHaveLength(1);
    expect(tareas).toHaveLength(1);
  });

  it('una petición concurrente que borró la foto no convierte el inicio idempotente en 410', async () => {
    const id = await entrada(); const repo = obtenerEntradas().repo; const leer = repo.leer.bind(repo);
    const lectura = vi.spyOn(repo, 'leer').mockImplementationOnce(async clave => {
      lectura.mockRestore();
      expect((await empezar(id)).status).toBe(201);
      return leer(clave);
    });
    const r = await empezar(id);
    expect(r.status).toBe(200); expect(tareas).toHaveLength(1);
    expect(almacen.claves().filter(k => /^caso:[A-Za-z0-9_-]{21}$/.test(k))).toHaveLength(1);
  });

  it('recupera la respuesta perdida del guion que creó el caso sin sobrescribir sus archivos', async () => {
    const id = await entrada(); const repo = contenedor.servicios.casos; const crearCaso = repo.crear.bind(repo);
    let idOriginal = '';
    vi.spyOn(repo, 'crear').mockImplementationOnce(async (...args) => {
      const caso = await crearCaso(...args); idOriginal = caso.id; throw new Error('Respuesta de creación perdida');
    });
    expect((await empezar(id)).status).toBe(500);
    const r = await empezar(id, { relato: 'Este otro relato no debe reemplazar al original.' });
    expect(r.status).toBe(200); expect(IniciarEntradaRespuesta.parse(await r.json()).id).toBe(idOriginal);
    expect(await repo.leerBoleta(idOriginal)).toEqual({ mime: 'image/png', bytes: PNG });
    expect((await repo.leer(idOriginal))!.relatoEscrito).toBe(RELATO_EJEMPLO);
  });

  it('dos selecciones válidas distintas comparten el primer plan y no crean destinos en ambos módulos', async () => {
    vi.stubEnv('SUSCRIPCIONES', '1'); instalar();
    const id = await entrada();
    const respuestas = await Promise.all([
      empezar(id, { tipoElegido: 'boleta', relato: RELATO_EJEMPLO }),
      empezar(id, { tipoElegido: 'suscripcion' }),
    ]);
    expect(respuestas.map(r => r.status).sort()).toEqual([200, 201]);
    const destinos = await Promise.all(respuestas.map(r => r.json()));
    expect(destinos[0]).toEqual(destinos[1]);
    expect(almacen.claves().filter(k => /^caso:[A-Za-z0-9_-]{21}$/.test(k) || /^sus:[A-Za-z0-9_-]{21}$/.test(k))).toHaveLength(1);
  });

  it('exige relato para reclamos y acepta audio con parámetros de codec', async () => {
    const id = await entrada();
    const vacio = await empezar(id, {});
    expect(vacio.status).toBe(422); expect(await codigo(vacio)).toBe('RELATO_VACIO');
    const corto = await empezar(id, { relato: 'corto' });
    expect(corto.status).toBe(422); expect(await codigo(corto)).toBe('RELATO_VACIO');
    expect((await empezar(id, { audio: new File(['%PDF-1.7'], 'nota.webm', { type: 'audio/webm' }) })).status).toBe(400);
    const r = await empezar(id, { audio: new File([WEBM], 'nota.webm', { type: 'audio/webm;codecs=opus' }) });
    expect(r.status).toBe(201);
    const destino = IniciarEntradaRespuesta.parse(await r.json());
    expect(await contenedor.servicios.casos.leerAudio(destino.id)).toEqual({ mime: 'audio/webm', bytes: WEBM });
    expect(await obtenerEntradas().almacen.get(`entrada-inicio:${id}`)).toBeNull();
    await asentar();
    expect(await contenedor.servicios.casos.leerAudio(destino.id)).toBeNull();
  });

  it('guardar plazos no exige relato cuando el camino está habilitado', async () => {
    vi.stubEnv('PLAZOS', '1'); instalar();
    const id = await entrada();
    const r = await empezar(id, { modo: 'plazos' });
    expect(r.status).toBe(201);
    const destino = IniciarEntradaRespuesta.parse(await r.json());
    expect(destino.tipo).toBe('plazos'); await asentar();
    expect(await contenedor.servicios.casos.leer(destino.id)).toMatchObject({ estado: 'plazos_guardados', persona: null });
  });

  it('un resultado idempotente se devuelve aunque el cupo de procesar esté agotado', async () => {
    const id = await entrada(); expect((await empezar(id)).status).toBe(201);
    const permitir = vi.spyOn(obtenerEntradas().limites, 'permitir').mockResolvedValue(false);
    expect((await empezar(id)).status).toBe(200); expect(permitir).not.toHaveBeenCalled();
  });
});

describe('R7: contacto de primera visita', () => {
  async function preparada() {
    const id = await entrada('cine-demo.png');
    const r = await empezar(id, {}); expect(r.status).toBe(201);
    const destino = IniciarEntradaRespuesta.parse(await r.json()); await asentar(); return destino.id;
  }
  beforeEach(() => { vi.stubEnv('SUSCRIPCIONES', '1'); instalar(); });

  it('EV-04/115: prepara sin persona, correo ni aviso; EV-116: el contacto programa una sola vez', async () => {
    const id = await preparada();
    expect(await modulo.servicios.suscripciones.leer(id)).toMatchObject({ estado: 'preparada', persona: null, aviso: null, solicitud: { correoContacto: null } });
    expect(falso.correo.enviados).toHaveLength(0);
    const [a, b] = await Promise.all([1, 2].map(() => contacto(json('/contacto', PERSONA), params(id))));
    expect([a!.status, b!.status]).toEqual([200, 200]);
    expect(await modulo.servicios.suscripciones.leer(id)).toMatchObject({ estado: 'vigilando', persona: PERSONA, solicitud: { correoContacto: PERSONA.correo }, aviso: { para: BUZON, correo: { estado: 'hecho' } } });
    expect(falso.correo.enviados).toHaveLength(1); expect(falso.correo.enviados[0]?.para).toBe(BUZON);
    const distinta = await contacto(json('/contacto', { ...PERSONA, nombre: 'Otra Persona' }), params(id));
    expect(distinta.status).toBe(409); expect(falso.correo.enviados).toHaveLength(1);
  });

  it('una preparada vence a las 24 horas y el contacto no la revive', async () => {
    const id = await preparada(); reloj = new Date(reloj.getTime() + 86_400_000);
    expect((await contacto(json('/contacto', PERSONA), params(id))).status).toBe(404);
    expect(falso.correo.enviados).toHaveLength(0);
  });

  it('inicios simultáneos y recuperación tras crear no cobran otra vez el cupo de suscripción', async () => {
    const id = await entrada('cine-demo.png');
    const permitir = vi.spyOn(modulo.servicios.limites, 'permitir');
    const respuestas = await Promise.all([empezar(id, {}), empezar(id, {})]);
    expect(respuestas.map(r => r.status).sort()).toEqual([200, 201]); expect(permitir).toHaveBeenCalledOnce();
    const otro = await entrada('cine-demo.png');
    const repo = modulo.servicios.suscripciones; const crearSub = repo.crear.bind(repo);
    vi.spyOn(repo, 'crear').mockImplementationOnce(async (...args) => { await crearSub(...args); throw new Error('Respuesta perdida'); });
    expect((await empezar(otro, {})).status).toBe(500);
    const cobros = permitir.mock.calls.length; permitir.mockResolvedValue(false);
    expect((await empezar(otro, {})).status).toBe(200); expect(permitir).toHaveBeenCalledTimes(cobros);
  });

  it('libera su marca de cupo si el servicio de límites lanza y permite reintentar', async () => {
    const id = await entrada('cine-demo.png');
    const permitir = vi.spyOn(modulo.servicios.limites, 'permitir').mockRejectedValueOnce(new Error('Límite sin respuesta'));
    expect((await empezar(id, {})).status).toBe(500);
    expect(await obtenerEntradas().almacen.get(`entrada-cupo:${id}`)).toBeNull();
    expect((await empezar(id, {})).status).toBe(200);
    expect(permitir).toHaveBeenCalledTimes(2);
  });

  it('valida contacto y rechaza el paso antes de que termine la lectura', async () => {
    const idEntrada = await entrada('cine-demo.png');
    const r = await empezar(idEntrada, {}); const destino = IniciarEntradaRespuesta.parse(await r.json());
    expect((await contacto(json('/contacto', PERSONA), params(destino.id))).status).toBe(409);
    await asentar();
    expect((await contacto(json('/contacto', { nombre: 'A', correo: 'mal' }), params(destino.id))).status).toBe(400);
    expect(falso.correo.enviados).toHaveLength(0);
  });

  it('EV-116: registra el enlace en el índice R4 cuando hay pepper y conserva su vencimiento', async () => {
    const pepper = 'p'.repeat(32); vi.stubEnv('CORREO_PEPPER', pepper); instalar();
    const id = await preparada();
    const s = await modulo.servicios.suscripciones.leer(id);
    expect((await contacto(json('/contacto', PERSONA), params(id))).status).toBe(200);
    const indice = almacen.miembros(`persona:${huellaCorreo(PERSONA.correo, pepper)}`);
    expect(indice).toEqual([{ miembro: `suscripcion:${id}`, puntaje: Date.parse(s!.venceEn) }]);
    expect(await modulo.servicios.suscripciones.leer(id)).toMatchObject({ venceEn: s!.venceEn });
    expect(almacen.claves().some(k => k.includes(PERSONA.correo))).toBe(false);
  });

  it('un reintento repara el índice tras un fallo posterior a guardar el contacto', async () => {
    const id = await preparada();
    const registrar = vi.spyOn(modulo.servicios.indiceCorreo!, 'registrar').mockRejectedValueOnce(new Error('Índice sin respuesta'));
    expect((await contacto(json('/contacto', PERSONA), params(id))).status).toBe(500);
    expect(await modulo.servicios.suscripciones.leer(id)).toMatchObject({ estado: 'vigilando', persona: PERSONA });
    expect(falso.correo.enviados).toHaveLength(0);
    expect((await contacto(json('/contacto', PERSONA), params(id))).status).toBe(200);
    expect(registrar).toHaveBeenCalledTimes(2); expect(falso.correo.enviados).toHaveLength(1);
  });
});

describe('R17: acumulación de datos por ruta', () => {
  async function recibido() {
    return contenedor.servicios.casos.crear({ tipo: 'vuelo', pais: 'MX', persona: null,
      relatoEscrito: 'Mi vuelo se retrasó y quiero solicitar una compensación.', boleta: { mime: 'image/png', bytes: PNG }, audio: null });
  }
  it('guarda respuestas de distintas peticiones y no consume corridas', async () => {
    const caso = await recibido();
    for (const [versionEsperada, respuestas] of [
      [0, { precioBoleto: 1000 }], [1, { minutosRetraso: 300 }], [2, { causa: 'tecnica' }],
    ] as const) {
      const r = await datos(json('/datos', { respuestas, versionEsperada }), params(caso.id));
      expect(r.status).toBe(200);
    }
    expect(await contenedor.servicios.casos.leer(caso.id)).toMatchObject({
      respuestas: { precioBoleto: 1000, minutosRetraso: 300, causa: 'tecnica' }, versionDatos: 3, enviosDatos: 3, corridas: 0,
    });
    expect(tareas).toHaveLength(0);
    const viejo = await datos(json('/datos', { respuestas: { precioBoleto: 2000 }, versionEsperada: 0 }), params(caso.id));
    expect(viejo.status).toBe(409); expect(await codigo(viejo)).toBe('VERSION_DESACTUALIZADA');
  });

  it('EV-127: cuatro respuestas de vuelo y una sola corrida del equipo', async () => {
    vi.stubEnv('VUELOS', '1'); instalar();
    const idEntrada = await entrada('pase-abordar.png');
    const r = await empezar(idEntrada, { relato: 'Mi vuelo se retrasó y quiero solicitar una compensación.' });
    expect(r.status).toBe(201);
    const destino = IniciarEntradaRespuesta.parse(await r.json());
    expect(await contenedor.servicios.casos.leer(destino.id)).toMatchObject({ estado: 'recibido', corridas: 0 });
    const respuestas = [{ precioBoleto: 1000 }, { minutosRetraso: 300 }, { causa: 'tecnica' }, { eleccion: 'reembolso' }];
    for (let i = 0; i < respuestas.length; i++) {
      const respuesta = await datos(json('/datos', { respuestas: respuestas[i], versionEsperada: i }), params(destino.id));
      expect(respuesta.status).toBe(200);
      expect((await contenedor.servicios.casos.leer(destino.id))!.corridas).toBe(i === 3 ? 1 : 0);
    }
    expect(tareas).toHaveLength(1); await asentar();
    expect(await contenedor.servicios.casos.leer(destino.id)).toMatchObject({
      estado: 'listo_para_aprobar', enviosDatos: 4, corridas: 1,
      respuestas: { precioBoleto: 1000, minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' },
    });
  });

  it('EV-127: la ruta anterior de procesar tampoco consume corridas si faltan datos', async () => {
    vi.stubEnv('VUELOS', '1'); instalar();
    const caso = await recibido();
    const r = await procesarAnterior(json('/procesar', {}), params(caso.id));
    expect(r.status).toBe(422); expect(await codigo(r)).toBe('FALTAN_DATOS');
    expect((await contenedor.servicios.casos.leer(caso.id))!.corridas).toBe(0);
    expect(tareas).toHaveLength(0);
  });

  it('con ENTRADA_UNICA apagada procesar conserva su comportamiento anterior', async () => {
    vi.stubEnv('ENTRADA_UNICA', '0');
    const caso = await recibido();
    expect((await procesarAnterior(json('/procesar', {}), params(caso.id))).status).toBe(202);
    expect((await contenedor.servicios.casos.leer(caso.id))!.corridas).toBe(1);
  });

  it('con COBROS, el estado de cuenta llega al módulo de cobro (C9) en vez del 409 de un tipo pendiente', async () => {
    // Antes de C9, cobro era el tipo pendiente de ejemplo. El 409 de un módulo pendiente sigue probado con
    // `retracto` en tests/servicios/modulosTipo.test.ts y limitesModulo.test.ts: la entrada única ya no llega a él.
    vi.stubEnv('COBROS', '1'); instalar();
    registrarModuloTipo(modulosOriginales.find(m => m.tipo === 'cobro')!);
    const id = await entrada('estado-cuenta.png');
    const r = await empezar(id, { relato: 'Me cobraron algo que no reconozco y quiero que me lo devuelvan.', pais: 'MX' });
    expect(r.ok).toBe(true);
    expect(await r.json()).toMatchObject({ tipo: 'cobro' });
  });

  it('una corrida viva rechaza los datos con 409 CORRIDA_EN_CURSO', async () => {
    const caso = await recibido();
    await contenedor.servicios.casos.iniciarCorrida(caso.id);
    const r = await datos(json('/datos', { respuestas: { precioBoleto: 1000 }, versionEsperada: 0 }), params(caso.id));
    expect(r.status).toBe(409); expect(await codigo(r)).toBe('CORRIDA_EN_CURSO');
    expect((await contenedor.servicios.casos.leer(caso.id))!.enviosDatos).toBe(0);
  });

  it.each(['solo_guardar', 'arrepentirse'] as const)('desde plazos_guardados acepta intencion %s y relanza una sola vez', async intencion => {
    vi.stubEnv('PLAZOS', '1'); instalar();
    registrarModuloTipo(moduloMinimo('plazos', () => {}));
    registrarModuloTipo(moduloMinimo('retracto', () => {}));
    const idEntrada = await entrada();
    const inicio = await empezar(idEntrada, { modo: 'plazos' });
    expect(inicio.status).toBe(201);
    const id = IniciarEntradaRespuesta.parse(await inicio.json()).id;
    expect((await datos(json('/datos', { respuestas: { fechaEntrega: '2026-12-10' }, versionEsperada: 0 }), params(id))).status).toBe(200);
    await asentar();
    expect((await contenedor.servicios.casos.leer(id))!.estado).toBe('plazos_guardados');
    const respuestas = await Promise.all([1, 2].map(() => datos(json('/datos', { respuestas: { intencion }, versionEsperada: 1 }), params(id))));
    expect(respuestas.map(r => r.status).sort()).toEqual([200, 409]); expect(tareas).toHaveLength(1);
    await asentar();
    expect(await contenedor.servicios.casos.leer(id)).toMatchObject({
      estado: intencion === 'arrepentirse' ? 'listo_para_aprobar' : 'plazos_guardados',
      tipo: intencion === 'arrepentirse' ? 'retracto' : 'plazos', corridas: 1,
      respuestas: { fechaEntrega: '2026-12-10', intencion }, versionDatos: 2, enviosDatos: 2,
    });
  });

  it('EV-128: cambiar el país vuelve a despachar con las respuestas acumuladas y sin gastar otro reintento', async () => {
    vi.stubEnv('PAISES_HABILITADOS', 'MX,CL'); instalar();
    const paises: string[] = [];
    contenedor.procesarCaso = async (id, runId, deps) => {
      const caso = (await deps.casos.leer(id))!; paises.push(caso.pais!);
      await deps.casos.cerrarCorrida(id, runId, { estado: 'error', error: { codigo: 'FALTA_FECHA', mensaje: 'Falta la fecha', agente: 'lector' } });
    };
    const idEntrada = await entrada(); const inicio = await empezar(idEntrada);
    const id = IniciarEntradaRespuesta.parse(await inicio.json()).id; await asentar();
    expect((await contenedor.servicios.casos.leer(id))!.corridas).toBe(1);
    const r = await datos(json('/datos', { respuestas: { pais: 'CL', fechaEntrega: '2026-11-23' }, versionEsperada: 0 }), params(id));
    expect(r.status).toBe(200); await asentar();
    expect(paises).toEqual(['MX', 'CL']);
    expect(await contenedor.servicios.casos.leer(id)).toMatchObject({ pais: 'CL', corridas: 1, respuestas: { pais: 'CL', fechaEntrega: '2026-11-23' } });
  });

  it('dos versiones simultáneas no pierden respuestas; solo una escritura gana', async () => {
    const caso = await recibido();
    const respuestas = await Promise.all([
      datos(json('/datos', { respuestas: { precioBoleto: 1000 }, versionEsperada: 0 }), params(caso.id)),
      datos(json('/datos', { respuestas: { minutosRetraso: 300 }, versionEsperada: 0 }), params(caso.id)),
    ]);
    expect(respuestas.map(r => r.status).sort()).toEqual([200, 409]);
    expect(await contenedor.servicios.casos.leer(caso.id)).toMatchObject({ versionDatos: 1, enviosDatos: 1, corridas: 0 });
  });

  it('el noveno envío de datos responde 429 sin afectar las tres corridas', async () => {
    const caso = await recibido();
    for (let i = 0; i < 8; i++) expect((await datos(json('/datos', { respuestas: { precioBoleto: 1000 + i }, versionEsperada: i }), params(caso.id))).status).toBe(200);
    const noveno = await datos(json('/datos', { respuestas: { precioBoleto: 2000 }, versionEsperada: 8 }), params(caso.id));
    expect(noveno.status).toBe(429); expect(await codigo(noveno)).toBe('LIMITE_DATOS');
    expect(await contenedor.servicios.casos.leer(caso.id)).toMatchObject({ enviosDatos: 8, corridas: 0, respuestas: { precioBoleto: 1007 } });
  });

  it('cambiar país conserva respuestas; un país apagado se rechaza antes de escribir', async () => {
    const caso = await recibido();
    await datos(json('/datos', { respuestas: { precioBoleto: 1000 }, versionEsperada: 0 }), params(caso.id));
    const apagado = await datos(json('/datos', { respuestas: { pais: 'CL' }, versionEsperada: 1 }), params(caso.id));
    expect(apagado.status).toBe(409);
    vi.stubEnv('PAISES_HABILITADOS', 'MX,CL'); reiniciarEnv();
    expect((await datos(json('/datos', { respuestas: { pais: 'CL' }, versionEsperada: 1 }), params(caso.id))).status).toBe(200);
    expect(await contenedor.servicios.casos.leer(caso.id)).toMatchObject({ pais: 'CL', respuestas: { precioBoleto: 1000, pais: 'CL' }, corridas: 0, versionDatos: 2 });
  });

  it('no acepta datos durante una aprobación y rechaza campos ajenos o un cuerpo excesivo', async () => {
    const caso = await recibido(); const repo = contenedor.servicios.casos;
    const token = await repo.tomarCandadoEnvio(caso.id);
    expect((await datos(json('/datos', { respuestas: { precioBoleto: 1000 }, versionEsperada: 0 }), params(caso.id))).status).toBe(409);
    await repo.soltarCandadoEnvio(caso.id, token!);
    expect((await datos(json('/datos', { respuestas: { desconocido: 1 }, versionEsperada: 0 }), params(caso.id))).status).toBe(400);
    expect((await datos(json('/datos', { extra: 'x'.repeat(16_384) }), params(caso.id))).status).toBe(413);
  });
});

describe('R5: aprobación compatible y captura congelada por ruta', () => {
  async function listo() {
    const idEntrada = await entrada(); const r = await empezar(idEntrada);
    const destino = IniciarEntradaRespuesta.parse(await r.json()); await asentar(); return destino.id;
  }
  it('EV-113/12: sin persona responde 422 y no envía; con persona envía y conserva identidad', async () => {
    const id = await listo();
    const sinPersona = await aprobar(json('/aprobar', { cartaVersion: 1 }), params(id));
    expect(sinPersona.status).toBe(422); expect(await codigo(sinPersona)).toBe('FALTA_PERSONA'); expect(falso.correo.enviados).toHaveLength(0);
    const r = await aprobar(json('/aprobar', { cartaVersion: 1, persona: PERSONA }), params(id));
    expect(r.status).toBe(200);
    const respuesta = AprobarRespuesta.parse(await r.json());
    expect(respuesta.caso).toMatchObject({ estado: 'enviado', persona: PERSONA, pais: 'MX', envio: { persona: PERSONA, cartaVersion: 1 } });
    expect((await contenedor.servicios.casos.leer(id))!.envio?.pdfBase64).not.toBeNull();
  });

  it('EV-114: un reintento con otro nombre envía los mismos bytes del primer intento', async () => {
    const id = await listo(); const enviar = contenedor.servicios.correo.enviar.bind(contenedor.servicios.correo);
    vi.spyOn(contenedor.servicios.correo, 'enviar').mockRejectedValueOnce(new Error('Sin respuesta')).mockImplementation(enviar);
    expect((await aprobar(json('/aprobar', { cartaVersion: 1, persona: PERSONA }), params(id))).status).toBe(502);
    const congelado = (await contenedor.servicios.casos.leer(id))!.envio!;
    const r = await aprobar(json('/aprobar', { cartaVersion: 1, persona: { nombre: 'Otro Nombre', correo: 'otra@example.com' } }), params(id));
    expect(r.status).toBe(200);
    const caso = AprobarRespuesta.parse(await r.json()).caso;
    expect(caso.envio?.persona).toEqual(PERSONA); expect((await contenedor.servicios.casos.leer(id))!.envio?.pdfBase64).toBe(congelado.pdfBase64);
    const adjunto = falso.correo.enviados[0]?.adjuntos?.[0];
    expect(Buffer.from(adjunto!.bytes).toString('base64')).toBe(congelado.pdfBase64);
  });

  it('EV-112: lee un registro anterior sin tipo y acepta { cartaVersion }', async () => {
    const id = await listo(); const registro = await contenedor.servicios.casos.leer(id);
    const viejo = { ...registro, persona: PERSONA } as Record<string, unknown>;
    for (const clave of ['tipo', 'plazos', 'clasificacion', 'vuelo', 'cobro']) delete viejo[clave];
    await almacen.set(`caso:${id}`, JSON.stringify(viejo), { ex: 14 * 86_400 });
    const r = await aprobar(json('/aprobar', { cartaVersion: 1 }), params(id));
    expect(r.status).toBe(200); expect(AprobarRespuesta.parse(await r.json()).caso.tipo).toBe('defecto');
  });
});
