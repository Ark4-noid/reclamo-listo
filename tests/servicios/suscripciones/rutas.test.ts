import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `after()` solo funciona dentro de una petición de Next: aquí se ejecuta en segundo plano.
const enSegundoPlano: Promise<unknown>[] = [];
vi.mock('next/server', () => ({
  after: (tarea: () => Promise<unknown>) => { enSegundoPlano.push(Promise.resolve().then(tarea)); },
}));

import {
  CrearSuscripcionRespuesta, DecidirRespuesta, RespuestaError, SuscripcionConEventos,
  type Contenedor, type ModuloSuscripciones,
} from '@/contracts';
import { PERSONA_EJEMPLO, crearContenedorFalso, crearOrquestadorSuscripcionFalso, type ContenedorFalso } from '@/fakes';
import { crearLimitesSuscripciones, reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { LIMITE_POR_HORA, crearLimitesRedis } from '@/services';
import { crearMensajeroSuscripciones } from '@/services/suscripciones';
import { POST as crearCaso } from '@/app/api/casos/route';
import { POST as crear } from '@/app/api/suscripciones/route';
import { GET as leer } from '@/app/api/suscripciones/[id]/route';
import { POST as procesar } from '@/app/api/suscripciones/[id]/procesar/route';
import { POST as decidir } from '@/app/api/suscripciones/[id]/decidir/route';
import { T0, crearBancoSuscripciones, type BancoSuscripciones } from './ayudas';

const BASE = 'http://localhost:3000';
const BUZON = 'buzon-demo@example.com';
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

let b: BancoSuscripciones;
let falso: ContenedorFalso;
let modulo: ModuloSuscripciones;

/** Contenedor con el repositorio de Redis (almacén simulado), límites reales de ambos módulos y correo falso. */
function instalar(o: { conModulo?: boolean; limiteDiario?: number } = {}) {
  b = crearBancoSuscripciones();
  falso = crearContenedorFalso({
    ahora: b.ahora, pausaMs: () => 1, correoSilencioso: true, buzonDemo: BUZON, permitidos: [PERSONA_EJEMPLO.correo],
  });
  // Reclamos y suscripciones sobre el MISMO Redis, cada uno con su instancia de límites.
  falso.servicios.limites = crearLimitesRedis(b.almacen, { limiteDiario: 150, ahora: b.ahora });
  modulo = {
    servicios: {
      suscripciones: b.repo,
      correo: falso.servicios.correo,
      limites: crearLimitesSuscripciones(b.almacen, { limiteDiario: o.limiteDiario ?? 30, ahora: b.ahora }),
      ahora: b.ahora,
    },
    procesar: crearOrquestadorSuscripcionFalso({ pausaMs: () => 1 }),
    ...crearMensajeroSuscripciones({ buzonDemo: BUZON, permitidos: [PERSONA_EJEMPLO.correo], urlBase: BASE }),
  };
  const contenedor: Contenedor = o.conModulo === false ? falso : { ...falso, suscripciones: modulo };
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = contenedor;
}

function formulario(cambios: Record<string, string | Blob | null> = {}, ip = '201.0.0.1'): Request {
  const campos: Record<string, string | Blob | null> = {
    nombre: PERSONA_EJEMPLO.nombre,
    correo: PERSONA_EJEMPLO.correo,
    captura: new File([PNG], 'bienvenida.png', { type: 'image/png' }),
    ...cambios,
  };
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) if (valor !== null) datos.append(clave, valor);
  return new Request(`${BASE}/api/suscripciones`, { method: 'POST', body: datos, headers: { 'x-forwarded-for': ip } });
}

const post = (ruta: string, cuerpo?: unknown) => new Request(`${BASE}${ruta}`, {
  method: 'POST',
  ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' } }),
});

const codigoDe = async (r: Response) => RespuestaError.parse(await r.json()).error.codigo;

async function registrar(): Promise<string> {
  const r = await crear(formulario());
  expect(r.status).toBe(201);
  return CrearSuscripcionRespuesta.parse(await r.json()).id;
}

async function sondear(id: string, desde = 0) {
  const r = await leer(new Request(`${BASE}/api/suscripciones/${id}?desde=${desde}`), params(id));
  expect(r.status).toBe(200);
  return SuscripcionConEventos.parse(await r.json());
}

/** Espera a que termine todo lo lanzado con `after()`. */
async function asentar(): Promise<void> {
  while (enSegundoPlano.length > 0) await Promise.allSettled(enSegundoPlano.splice(0));
}

/** Registra y procesa hasta `vigilando`, con el aviso ya asegurado. */
async function hastaVigilando(): Promise<string> {
  const id = await registrar();
  expect((await procesar(post(`/api/suscripciones/${id}/procesar`), params(id))).status).toBe(202);
  await asentar();
  return id;
}

beforeEach(() => {
  enSegundoPlano.length = 0;
  instalar();
});
afterEach(async () => {
  await asentar();
  reiniciarContenedor();
  reiniciarEnv();
  delete process.env.MAINTENANCE;
  delete process.env.FOLLOWUP_SECONDS;
});

describe('rutas de suscripciones', () => {
  it('con la bandera apagada las cuatro rutas responden 404', async () => {
    instalar({ conModulo: false });
    const respuestas = [
      await crear(formulario()),
      await leer(new Request(`${BASE}/api/suscripciones/x`), params('x')),
      await procesar(post('/api/suscripciones/x/procesar'), params('x')),
      await decidir(post('/api/suscripciones/x/decidir', { decision: 'mantener' }), params('x')),
    ];
    expect(respuestas.map(r => r.status)).toEqual([404, 404, 404, 404]);
    for (const r of respuestas) expect(await codigoDe(r)).toBe('SUSCRIPCION_NO_EXISTE');
    // Y las de reclamos siguen igual, sin el módulo.
    expect(b.almacen.claves()).toEqual([]);
  });

  it('crear → procesar (202) → vigilando con el aviso programado; el GET devuelve eventos desde un seq', async () => {
    const id = await registrar();
    expect((await sondear(id)).suscripcion).toMatchObject({ estado: 'recibido', persona: PERSONA_EJEMPLO, corridas: 0 });
    expect(await b.repo.leerCaptura(id)).toEqual({ mime: 'image/png', bytes: PNG });

    const r = await procesar(post(`/api/suscripciones/${id}/procesar`), params(id));
    expect(r.status).toBe(202);
    const { runId } = (await r.json()) as { runId: string };
    await asentar();

    const lectura = await sondear(id);
    expect(lectura.ahora).toBe(new Date(T0).toISOString());
    expect(lectura.suscripcion).toMatchObject({
      estado: 'vigilando', runId, corridas: 1, datos: { servicio: 'Cine Demo', fechaCobro: '2026-12-19' },
      aviso: { correo: { estado: 'hecho', clave: `aviso-sus:${id}` } }, decision: null, error: null,
    });
    expect(lectura.eventos.at(0)).toMatchObject({ seq: 1, tipo: 'caso.estado', estado: 'procesando' });
    expect(lectura.eventos.at(-1)).toMatchObject({ tipo: 'caso.listo' });
    const resto = await sondear(id, 3);
    expect(resto.eventos).toEqual(lectura.eventos.slice(3));

    // Repetir «procesar» no inicia otra corrida.
    const otra = await procesar(post(`/api/suscripciones/${id}/procesar`), params(id));
    expect(otra.status).toBe(200);
    expect(await otra.json()).toEqual({ runId });
    await asentar();
    expect(falso.correo.enviados).toHaveLength(1);
  });

  it('instante único: lo que se programa en el correo, la transición de la lectura y el GET usan el mismo valor', async () => {
    process.env.FOLLOWUP_SECONDS = '60';
    reiniciarEnv();
    const id = await hastaVigilando();
    const { suscripcion } = await sondear(id);
    const instante = suscripcion.aviso!.instante;
    expect(instante).toBe(new Date(T0 + 60_000).toISOString());
    expect(suscripcion.aviso).toMatchObject({ adelantado: true, segundosAdelanto: 60, programado: true });
    expect(suscripcion.aviso!.instanteReal).not.toBe(instante);

    // (a) Resend recibe ese instante.
    expect(falso.correo.intentos).toHaveLength(1);
    expect(falso.correo.intentos[0]).toMatchObject({ para: PERSONA_EJEMPLO.correo, claveIdempotencia: `aviso-sus:${id}` });
    expect(falso.correo.intentos[0]!.programarPara?.toISOString()).toBe(instante);

    // (b) La lectura cambia de estado exactamente en ese instante, ni un segundo antes.
    b.avanzar(59);
    expect((await sondear(id)).suscripcion.estado).toBe('vigilando');
    b.avanzar(1);
    const llegada = await sondear(id);
    expect(llegada.ahora).toBe(instante);
    expect(llegada.suscripcion).toMatchObject({ estado: 'toca_decidir', aviso: { instante } });
  });

  it('recuperación: si el aviso quedó sin programar tras el cierre, el siguiente GET lo programa una sola vez', async () => {
    const id = await registrar();
    // El servidor «se cae» después del cierre: asegurarAviso no llega a correr.
    const real = modulo.asegurarAviso;
    modulo.asegurarAviso = async () => { throw new Error('la función murió'); };
    await procesar(post(`/api/suscripciones/${id}/procesar`), params(id));
    await asentar();
    expect((await b.repo.leer(id))!.aviso!.correo).toMatchObject({ estado: 'pendiente', en: null });
    expect(falso.correo.intentos).toHaveLength(0);

    modulo.asegurarAviso = real;
    await Promise.all([sondear(id), sondear(id), sondear(id)]);
    await asentar();
    expect(falso.correo.enviados).toHaveLength(1);
    expect((await sondear(id)).suscripcion.aviso!.correo).toMatchObject({ estado: 'hecho' });
    await asentar();
    expect(falso.correo.intentos).toHaveLength(1); // ya hecho: las lecturas siguientes no vuelven a llamar
  });

  it('decidir por la ruta: mantener cierra el registro y retira el aviso programado', async () => {
    const id = await hastaVigilando();
    const r = await decidir(post(`/api/suscripciones/${id}/decidir`, { decision: 'mantener' }), params(id));
    expect(r.status).toBe(200);
    const { suscripcion, pasos } = DecidirRespuesta.parse(await r.json());
    expect(suscripcion).toMatchObject({ estado: 'mantenida', decision: { opcion: 'mantener', correo: null }, aviso: { correo: { estado: 'cancelado' } } });
    expect(pasos.map(p => p.paso)).toEqual(['aviso']);
    const contraria = await decidir(post(`/api/suscripciones/${id}/decidir`, { decision: 'cancelar' }), params(id));
    expect(contraria.status).toBe(409);
    expect(await codigoDe(contraria)).toBe('DECISION_YA_TOMADA');
    const mala = await decidir(post(`/api/suscripciones/${id}/decidir`, { decision: 'pausar' }), params(id));
    expect(mala.status).toBe(400);
  });

  it('crear valida nombre, correo, tipo y peso de la captura', async () => {
    const casos: [Record<string, string | Blob | null>, number, string][] = [
      [{ nombre: 'A' }, 400, 'DATOS_INVALIDOS'],
      [{ correo: 'no-es-correo' }, 400, 'DATOS_INVALIDOS'],
      [{ captura: null }, 400, 'DATOS_INVALIDOS'],
      [{ captura: 'texto' }, 400, 'DATOS_INVALIDOS'],
      [{ captura: new File([PNG], 'x.pdf', { type: 'application/pdf' }) }, 400, 'DATOS_INVALIDOS'],
      [{ captura: new File([new Uint8Array(1_000_001)], 'grande.png', { type: 'image/png' }) }, 413, 'ARCHIVO_GRANDE'],
    ];
    for (const [cambios, estado, codigo] of casos) {
      const r = await crear(formulario(cambios));
      expect(r.status).toBe(estado);
      expect(await codigoDe(r)).toBe(codigo);
    }
    expect(b.almacen.claves().filter(c => !c.startsWith('sus:limite:'))).toEqual([]);
    const conEspacios = await crear(formulario({ correo: `  ${PERSONA_EJEMPLO.correo} `, captura: new File([PNG], 'x.jpg', { type: 'image/jpeg;x=1' }) }));
    expect(conEspacios.status).toBe(201);
  });

  it('fechaCobroManual: se guarda al iniciar la corrida; fuera de [hoy, hoy + 30] responde 400', async () => {
    const id = await registrar();
    // Hoy en México es 12 de diciembre de 2026.
    for (const fecha of ['2026-12-11', '2027-01-12', '2026-13-40', 'mañana']) {
      const r = await procesar(post(`/api/suscripciones/${id}/procesar`, { fechaCobroManual: fecha }), params(id));
      expect(r.status).toBe(400);
      expect(await codigoDe(r)).toBe('DATOS_INVALIDOS');
    }
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'recibido', corridas: 0, fechaCobroManual: null });

    const r = await procesar(post(`/api/suscripciones/${id}/procesar`, { fechaCobroManual: '2027-01-11' }), params(id));
    expect(r.status).toBe(202);
    await asentar();
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'vigilando', fechaCobroManual: '2027-01-11', datos: { fechaCobro: '2027-01-11', fechaCobroOrigen: 'persona' } });
  });

  it('el día de la fecha manual es el de México, no el UTC', async () => {
    const id = await registrar();
    b.avanzar(11 * 3600); // 2026-12-13T02:00Z: en México sigue siendo 12 de diciembre
    const hoyMexico = await procesar(post(`/api/suscripciones/${id}/procesar`, { fechaCobroManual: '2026-12-12' }), params(id));
    expect(hoyMexico.status).toBe(202);
  });

  it('404 si no existe, 400 con desde inválido, 409 sin reintentos y 503 en mantenimiento (las lecturas siguen)', async () => {
    expect((await leer(new Request(`${BASE}/api/suscripciones/nada`), params('nada'))).status).toBe(404);
    expect((await procesar(post('/api/suscripciones/nada/procesar'), params('nada'))).status).toBe(404);
    const id = await registrar();
    expect((await leer(new Request(`${BASE}/api/suscripciones/${id}?desde=-1`), params(id))).status).toBe(400);

    modulo.procesar = async () => { throw new Error('se cayó'); };
    for (let corrida = 1; corrida <= 3; corrida += 1) {
      expect((await procesar(post(`/api/suscripciones/${id}/procesar`), params(id))).status).toBe(202);
      await asentar();
      expect((await sondear(id)).suscripcion).toMatchObject({ estado: 'error', corridas: corrida, error: { codigo: 'ERROR_INTERNO' } });
    }
    const cuarta = await procesar(post(`/api/suscripciones/${id}/procesar`), params(id));
    expect(cuarta.status).toBe(409);
    expect(await codigoDe(cuarta)).toBe('SIN_REINTENTOS');

    process.env.MAINTENANCE = '1';
    const escrituras = [
      await crear(formulario()),
      await procesar(post(`/api/suscripciones/${id}/procesar`), params(id)),
      await decidir(post(`/api/suscripciones/${id}/decidir`, { decision: 'mantener' }), params(id)),
    ];
    expect(escrituras.map(r => r.status)).toEqual([503, 503, 503]);
    expect((await leer(new Request(`${BASE}/api/suscripciones/${id}`), params(id))).status).toBe(200);
  });
});

describe('límites propios de suscripciones', () => {
  function formularioCaso(ip: string): Request {
    const datos = new FormData();
    datos.append('nombre', PERSONA_EJEMPLO.nombre);
    datos.append('correo', PERSONA_EJEMPLO.correo);
    datos.append('pais', 'MX');
    datos.append('relato', 'Compré una pantalla y a las dos semanas dejó de encender. Quiero que me la cambien.');
    datos.append('boleta', new File([PNG], 'ticket.png', { type: 'image/png' }));
    return new Request(`${BASE}/api/casos`, { method: 'POST', body: datos, headers: { 'x-forwarded-for': ip } });
  }

  it('agotar crear de suscripciones por IP no impide crear un reclamo, y al revés', async () => {
    const tope = LIMITE_POR_HORA.crear;
    for (let i = 0; i < tope; i += 1) expect((await crear(formulario({}, '201.0.0.9'))).status).toBe(201);
    const pasada = await crear(formulario({}, '201.0.0.9'));
    expect(pasada.status).toBe(429);
    expect(await codigoDe(pasada)).toBe('LIMITE_ALCANZADO');
    expect((await crearCaso(formularioCaso('201.0.0.9'))).status).toBe(201);

    // Al revés, con otra IP: se agotan los reclamos y las suscripciones siguen.
    for (let i = 0; i < tope; i += 1) expect((await crearCaso(formularioCaso('201.0.0.8'))).status).toBe(201);
    expect((await crearCaso(formularioCaso('201.0.0.8'))).status).toBe(429);
    expect((await crear(formulario({}, '201.0.0.8'))).status).toBe(201);

    const claves = b.almacen.claves();
    expect(claves).toContain('sus:limite:crear:ip:201.0.0.9:2026-12-12T15');
    expect(claves).toContain('limite:crear:ip:201.0.0.9:2026-12-12T15');
    expect(claves).toContain('sus:limite:dia:2026-12-12');
    expect(claves).toContain('limite:dia:2026-12-12');
  });

  it('el tope diario de suscripciones es propio: no gasta ni depende del de reclamos', async () => {
    instalar({ limiteDiario: 3 });
    for (let i = 1; i <= 3; i += 1) expect((await crear(formulario({}, `201.0.1.${i}`))).status).toBe(201);
    expect((await crear(formulario({}, '201.0.1.4'))).status).toBe(429);
    expect(await b.almacen.get('sus:limite:dia:2026-12-12')).toBe('4');
    expect(await b.almacen.get('limite:dia:2026-12-12')).toBeNull();
    // Reclamos sigue creando desde esa misma IP…
    expect((await crearCaso(formularioCaso('201.0.1.4'))).status).toBe(201);
    expect(await b.almacen.get('limite:dia:2026-12-12')).toBe('1');
    // …y crear reclamos no gasta el tope de suscripciones.
    expect(await b.almacen.get('sus:limite:dia:2026-12-12')).toBe('4');
    b.avanzar(86_400);
    expect((await crear(formulario({}, '201.0.1.4'))).status).toBe(201);
  });
});
