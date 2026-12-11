import { afterEach, describe, expect, it, vi } from 'vitest';
import { Clasificacion } from '@/contracts';
import { crearJevFalso, respuestaJevFalsa, type GuionJev } from '@/fakes/jevFalso';
import { jevClasificadorActivo, leerEnv } from '@/lib/env';
import type { PrepararImagenJev } from '@/services/entradas/imagenJev';
import {
  clasificarConRapido, crearConsultaJev, decidirConJev, ErrorHttpJev, lineaRegistroJev, MODELO_JEV, opcionesJevDeEntorno,
  peticionJev, rastroDeDecision, TOPE_JEV_MS, URL_JEV,
} from '@/services/entradas/jev';
import { textoRastroRapido } from '@/services/entradas/procesar';
import { ENTRADA_INICIAL, paisNoHabilitado, vista } from '@/components/entrada/motorEntrada';

const imagen = { mime: 'image/jpeg', bytes: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]) };
const preparar: PrepararImagenJev = async ({ bytes }) => ({ bytes, formato: 'jpg', ancho: 800, alto: 600 });
const CLAUDE: Clasificacion = {
  tipo: 'boleta', confianza: 0.93, pais: 'MX', paisOrigen: 'documento', senales: ['Moneda MXN'], resumen: 'Ticket de Tienda Demo',
};

function reloj(pasos: number[]) {
  let i = 0;
  return () => pasos[Math.min(i++, pasos.length - 1)]!;
}

async function clasificar(guion: GuionJev, zonaHoraria?: string) {
  const consultar = crearJevFalso(guion);
  const claude = vi.fn(async () => CLAUDE);
  const registrar = vi.fn();
  const r = await clasificarConRapido({ imagen, zonaHoraria }, { jev: { consultar, preparar }, claude, registrar });
  return { ...r, claude, registrar, consultar };
}

afterEach(() => { vi.useRealTimers(); });

describe('clasificador rápido (Jev) antes de Claude', () => {
  it('con confianza alta usa el tipo de Jev, no llama a Claude y el país sale de la zona horaria', async () => {
    const r = await clasificar({ opcion: 'pase_de_abordar', confianza: 0.92 }, 'America/Mexico_City');
    expect(r.claude).not.toHaveBeenCalled();
    expect(r.decision).toMatchObject({
      decision: 'usar', tipo: 'pase_abordar', confianza: 0.92, pais: 'MX', confianzaPais: 1, modelo: 'jev-1.14.0',
    });
    expect(r.clasificacion).toEqual({
      tipo: 'pase_abordar', confianza: 0.92, pais: 'MX', paisOrigen: 'documento', senales: [], resumen: 'Pase de abordar',
      rapido: { decision: 'usado', tipo: 'pase_abordar', confianza: 0.92, pais: 'MX', confianzaPais: 1, ms: expect.any(Number) },
    });
  });

  it('navegador en Santiago con documento mexicano y Jev seguro: MX por documento, sin preguntar «¿Dónde fue?»', async () => {
    const r = await clasificar({ opcion: 'pase_de_abordar', confianza: 0.95, pais: 'mexico', confianzaPais: 0.97 }, 'America/Santiago');
    expect(r.claude).not.toHaveBeenCalled();
    expect(r.clasificacion).toMatchObject({ tipo: 'pase_abordar', pais: 'MX', paisOrigen: 'documento' });
    const config = { suscripciones: true, plazos: true, vuelos: true, cobros: true, paisesHabilitados: ['MX'] as const };
    const estado = { ...ENTRADA_INICIAL, foto: { fase: 'leida' as const, turno: 1, entradaId: 'e1', clasificacion: r.clasificacion } };
    expect(paisNoHabilitado(estado, config)).toBe(false);
    expect(vista(estado, config)).toBe('inicio');
  });

  it('documento chileno seguro: CL por documento', async () => {
    const r = await clasificar({ opcion: 'boleta_o_ticket', confianza: 0.9, pais: 'chile', confianzaPais: 0.85 }, 'America/Mexico_City');
    expect(r.clasificacion).toMatchObject({ tipo: 'boleta', pais: 'CL', paisOrigen: 'documento' });
  });

  it.each([
    ['boleta_o_ticket', 'boleta'],
    ['estado_de_cuenta_o_cartola', 'estado_cuenta'],
    ['captura_de_suscripcion', 'suscripcion'],
  ] as const)('mapea %s a %s', async (opcion, tipo) => {
    const r = await clasificar({ opcion, confianza: 0.8, confianzaPais: 0.8 }, 'America/Santiago');
    expect(r.clasificacion).toMatchObject({ tipo, pais: 'MX', paisOrigen: 'documento' });
  });

  it.each<[string, GuionJev, string, object]>([
    ['confianza baja', { opcion: 'pase_de_abordar', confianza: 0.79 }, 'confianza_baja',
      { decision: 'duda', tipo: 'pase_abordar', confianza: 0.79, pais: 'MX', confianzaPais: 1 }],
    ['«otro» aunque esté seguro', { opcion: 'otro', confianza: 0.99 }, 'otro',
      { decision: 'otro', tipo: 'otro', confianza: 0.99, pais: 'MX', confianzaPais: 1 }],
    ['tipo seguro y país dudoso', { opcion: 'pase_de_abordar', confianza: 0.99, pais: 'mexico', confianzaPais: 0.79 }, 'pais_dudoso',
      { decision: 'duda_pais', tipo: 'pase_abordar', confianza: 0.99, pais: 'MX', confianzaPais: 0.79 }],
    ['país «No se puede saber»', { opcion: 'boleta_o_ticket', confianza: 0.99, pais: 'no_se_puede_saber', confianzaPais: 0.99 },
      'pais_dudoso', { decision: 'duda_pais', tipo: 'boleta', confianza: 0.99, confianzaPais: 0.99 }],
    ['país fuera de la lista', { opcion: 'boleta_o_ticket', confianza: 0.99, pais: 'peru', confianzaPais: 0.99 }, 'respuesta_invalida',
      { decision: 'invalida' }],
    ['país heredado del prototipo', { opcion: 'boleta_o_ticket', confianza: 0.99, pais: 'constructor', confianzaPais: 0.99 },
      'respuesta_invalida', { decision: 'invalida' }],
    ['respuesta sin la pregunta de país', { tipo: 'invalida', cuerpo: (() => {
      const { answers: { tipo }, ...resto } = respuestaJevFalsa('pase_de_abordar', 0.99);
      return { ...resto, answers: { tipo } };
    })() }, 'respuesta_invalida', { decision: 'invalida' }],
    ['confianza de país fuera de rango', { tipo: 'invalida', cuerpo: respuestaJevFalsa('pase_de_abordar', 0.99, 'mexico', 1.5) },
      'respuesta_invalida', { decision: 'invalida' }],
    ['error HTTP', { estado: 500 }, 'error_http', { decision: 'error' }],
    ['límite de peticiones', { estado: 429 }, 'error_http', { decision: 'error' }],
    ['error de red', { tipo: 'red' }, 'error_red', { decision: 'error' }],
    ['respuesta sin la pregunta', { tipo: 'invalida' }, 'respuesta_invalida', { decision: 'invalida' }],
    ['opción que no existe', { opcion: 'factura', confianza: 0.99 }, 'respuesta_invalida', { decision: 'invalida' }],
    ['confianza fuera de rango', { tipo: 'invalida', cuerpo: respuestaJevFalsa('pase_de_abordar', 1.5) }, 'respuesta_invalida',
      { decision: 'invalida' }],
    ['cuerpo que no es objeto', { tipo: 'invalida', cuerpo: 'hola' }, 'respuesta_invalida', { decision: 'invalida' }],
  ])('ante %s clasifica Claude como hoy y deja el rastro', async (_, guion, motivo, rastro) => {
    const r = await clasificar(guion);
    expect(r.claude).toHaveBeenCalledOnce();
    expect(r.clasificacion).toEqual({ ...CLAUDE, rapido: { ...rastro, ms: expect.any(Number) } });
    expect(Clasificacion.parse(r.clasificacion)).toEqual(r.clasificacion);
    expect(r.decision).toMatchObject({ decision: 'dudar', motivo });
  });

  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'una opción heredada del prototipo (%s) es inválida y clasifica Claude (revisión #94, punto 2)', async opcion => {
      const r = await clasificar({ opcion, confianza: 0.99 });
      expect(r.claude).toHaveBeenCalledOnce();
      expect(r.decision).toMatchObject({ decision: 'dudar', motivo: 'respuesta_invalida' });
      expect(Clasificacion.safeParse(r.clasificacion).success).toBe(true);
      expect(r.clasificacion).toMatchObject({ ...CLAUDE, rapido: { decision: 'invalida' } });
    },
  );

  it('el modelo que informa el proveedor solo llega al registro si es un identificador válido (revisión #94, punto 3)', async () => {
    const intruso = 'MARIANA TORRES / RESERVACION XK7Q2P\n[otra linea]';
    const cuerpo = { ...respuestaJevFalsa('pase_de_abordar', 0.95), model: intruso };
    const r = await clasificar({ tipo: 'invalida', cuerpo });
    const linea = String(r.registrar.mock.calls[0]![0]);
    expect(r.decision).toMatchObject({ decision: 'usar', modelo: 'no_reconocido' });
    expect(linea).toMatch(/modelo=no_reconocido$/);
    expect(linea).not.toMatch(/MARIANA|XK7Q2P|\n/);
    const largo = await clasificar({ tipo: 'invalida', cuerpo: { ...cuerpo, model: `jev-${'1'.repeat(40)}` } });
    expect(largo.decision).toMatchObject({ modelo: 'no_reconocido' });
    const valido = await clasificar({ tipo: 'invalida', cuerpo: { ...cuerpo, model: 'jev-1.14.0' } });
    expect(valido.decision).toMatchObject({ modelo: 'jev-1.14.0' });
  });

  it('el rastro nunca viene de Claude: solo lo fija este código', async () => {
    const inventado = { ...CLAUDE, rapido: { decision: 'usado' as const, tipo: 'boleta' as const, confianza: 1, ms: 1 } };
    const sinJev = await clasificarConRapido({ imagen }, { jev: null, claude: async () => inventado, registrar: () => {} });
    expect(sinJev.clasificacion).toEqual(CLAUDE);
    const consultar = crearJevFalso({ estado: 503 });
    const conJev = await clasificarConRapido({ imagen }, { jev: { consultar, preparar }, claude: async () => inventado, registrar: () => {} });
    expect(conJev.clasificacion.rapido).toEqual({ decision: 'error', ms: expect.any(Number) });
  });

  it('a los 3 s abandona a Jev, cancela la consulta y clasifica Claude', async () => {
    vi.useFakeTimers();
    let senal: AbortSignal | undefined;
    const consultar = vi.fn((_: unknown, s: AbortSignal) => { senal = s; return new Promise<never>(() => {}); });
    const claude = vi.fn(async () => CLAUDE);
    const resultado = clasificarConRapido({ imagen }, { jev: { consultar, preparar }, claude, registrar: () => {} });
    await vi.advanceTimersByTimeAsync(TOPE_JEV_MS - 1);
    expect(claude).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    const r = await resultado;
    expect(r.decision).toMatchObject({ decision: 'dudar', motivo: 'tiempo' });
    expect(r.clasificacion).toEqual({ ...CLAUDE, rapido: { decision: 'tiempo', ms: expect.any(Number) } });
    expect(senal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('el tope incluye la preparación de la imagen y una consulta que respeta la cancelación', async () => {
    vi.useFakeTimers();
    const lenta: PrepararImagenJev = () => new Promise(() => {});
    const d = decidirConJev(imagen, { consultar: crearJevFalso({ tipo: 'tiempo' }), preparar: lenta });
    await vi.advanceTimersByTimeAsync(TOPE_JEV_MS);
    expect(await d).toMatchObject({ decision: 'dudar', motivo: 'tiempo' });
    const consultar = crearJevFalso({ tipo: 'tiempo' });
    const d2 = decidirConJev(imagen, { consultar, preparar });
    await vi.advanceTimersByTimeAsync(TOPE_JEV_MS);
    expect(await d2).toMatchObject({ decision: 'dudar', motivo: 'tiempo' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('una imagen que no se puede preparar no llega a Jev y clasifica Claude', async () => {
    const consultar = crearJevFalso({ opcion: 'pase_de_abordar', confianza: 0.99 });
    const claude = vi.fn(async () => CLAUDE);
    const falla: PrepararImagenJev = async () => { throw new Error('formato'); };
    const r = await clasificarConRapido({ imagen }, { jev: { consultar, preparar: falla }, claude, registrar: () => {} });
    expect(consultar.llamadas).toHaveLength(0);
    expect(r.decision).toMatchObject({ decision: 'dudar', motivo: 'redimensionado' });
    expect(r.clasificacion).toEqual({ ...CLAUDE, rapido: { decision: 'error', ms: expect.any(Number) } });
  });

  it('mide la latencia de la consulta', async () => {
    const d = await decidirConJev(imagen, {
      consultar: crearJevFalso({ opcion: 'boleta_o_ticket', confianza: 0.9 }), preparar, ahora: reloj([1000, 1110]),
    });
    expect(d).toMatchObject({ decision: 'usar', ms: 110 });
  });
});

describe('rastro y registro del clasificador rápido', () => {
  it('el tablero muestra decisión, confianza y latencia, o que dudó', () => {
    const usado = rastroDeDecision({
      decision: 'usar', tipo: 'pase_abordar', confianza: 1, pais: 'MX', confianzaPais: 1, ms: 250, modelo: 'jev-1.14.0',
    });
    expect(usado).toEqual({ decision: 'usado', tipo: 'pase_abordar', confianza: 1, pais: 'MX', confianzaPais: 1, ms: 250 });
    expect(textoRastroRapido(usado)).toBe('Clasificador rápido: pase de abordar · México · 1,00 · 0,25 s');
    // La confianza mostrada es la menor de las dos.
    expect(textoRastroRapido({ ...usado, pais: 'CL', confianza: 0.95, confianzaPais: 0.88 }))
      .toBe('Clasificador rápido: pase de abordar · Chile · 0,88 · 0,25 s');
    // Un rastro guardado antes de la pregunta de país se sigue mostrando.
    expect(textoRastroRapido({ decision: 'usado', tipo: 'boleta', confianza: 0.92, ms: 110 }))
      .toBe('Clasificador rápido: boleta o ticket · 0,92 · 0,11 s');
    expect(textoRastroRapido({ decision: 'duda_pais', tipo: 'boleta', confianza: 0.99, ms: 200 }))
      .toBe('Clasificador rápido dudó del país; revisa Claude');
    for (const decision of ['duda', 'otro', 'error', 'tiempo', 'invalida'] as const) {
      expect(textoRastroRapido({ decision, ms: 200 })).toBe('Clasificador rápido dudó; revisa Claude');
    }
    // El código HTTP queda en el registro del servidor, no en el rastro que se guarda.
    expect(rastroDeDecision({ decision: 'dudar', motivo: 'error_http', estado: 401, confianza: null, ms: 40, modelo: null }))
      .toEqual({ decision: 'error', ms: 40 });
  });

  it('el registro guarda latencia y decisión, nunca la imagen ni la petición', async () => {
    const r = await clasificar({ opcion: 'boleta_o_ticket', confianza: 0.91 });
    expect(r.registrar).toHaveBeenCalledOnce();
    const linea = String(r.registrar.mock.calls[0]![0]);
    expect(linea).toMatch(/^\[jev\] decision=usar tipo=boleta confianza=0\.91 pais=MX confianza_pais=1\.00 ms=\d+ modelo=jev-1\.14\.0$/);
    expect(linea).not.toContain(Buffer.from(imagen.bytes).toString('base64'));
    expect(lineaRegistroJev({ decision: 'dudar', motivo: 'error_http', estado: 401, confianza: null, ms: 40, modelo: null }))
      .toBe('[jev] decision=dudar motivo=error_http estado=401 ms=40');
    expect(lineaRegistroJev({ decision: 'dudar', motivo: 'confianza_baja', tipo: 'pase_abordar', confianza: 0.6, ms: 95, modelo: 'jev-1.14.0' }))
      .toBe('[jev] decision=dudar motivo=confianza_baja tipo=pase_abordar confianza=0.60 ms=95 modelo=jev-1.14.0');
  });
});

describe('cliente HTTP de Jev', () => {
  it('envía la pregunta choice con la imagen, el modelo y las cabeceras documentadas', async () => {
    const hacerFetch = vi.fn(async () => Response.json(respuestaJevFalsa('pase_de_abordar', 0.9)));
    const consultar = crearConsultaJev({ apiKey: 'clave-de-prueba', fetch: hacerFetch });
    const peticion = peticionJev({ bytes: imagen.bytes, formato: 'jpg' }, 'documento-ref');
    const senal = new AbortController().signal;
    await consultar(peticion, senal);
    const [url, init] = hacerFetch.mock.calls[0]! as unknown as [string, RequestInit];
    expect(url).toBe(URL_JEV);
    expect(init).toMatchObject({ method: 'POST', signal: senal });
    expect(init.headers).toEqual({
      Authorization: 'Bearer clave-de-prueba', 'Content-Type': 'application/json', 'TypeSafe-Danger-Zone-Images': 'true',
    });
    const cuerpo = JSON.parse(String(init.body));
    expect(cuerpo).toMatchObject({
      model: MODELO_JEV,
      state: { documento: 'documento-ref' },
      assets: { 'documento-ref': { type: 'image', format: 'jpg', data_base64: Buffer.from(imagen.bytes).toString('base64') } },
      questions: { tipo: { type: 'choice' }, pais: { type: 'choice' } },
    });
    // Una sola petición, la imagen una sola vez (en state) y las dos preguntas la nombran por su campo.
    expect(JSON.stringify(cuerpo).split('documento-ref')).toHaveLength(3);
    expect(cuerpo.questions.pais.instructions).toMatch(/MXN or CLP.*RFC or RUT.*16% or 19%.*\.mx or \.cl.*airports/);
    expect(Object.keys(cuerpo.questions.pais.criteria)).toEqual(['mexico', 'chile', 'no_se_puede_saber']);
    expect(Object.keys(cuerpo.questions.tipo.criteria)).toEqual([
      'boleta_o_ticket', 'pase_de_abordar', 'estado_de_cuenta_o_cartola', 'captura_de_suscripcion', 'otro',
    ]);
  });

  it('un estado de error lanza ErrorHttpJev sin leer el cuerpo', async () => {
    const respuesta = new Response('detalle con texto del documento', { status: 400 });
    const leer = vi.spyOn(respuesta, 'text');
    const consultar = crearConsultaJev({ apiKey: 'clave', fetch: async () => respuesta });
    const error = await consultar({}, new AbortController().signal).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorHttpJev);
    expect((error as ErrorHttpJev).estado).toBe(400);
    expect(String(error)).not.toContain('documento');
    expect(leer).not.toHaveBeenCalled();
  });

  it('un cuerpo que no es JSON es una respuesta inválida', async () => {
    const consultar = crearConsultaJev({ apiKey: 'clave', fetch: async () => new Response('<html>', { status: 200 }) });
    expect(await decidirConJev(imagen, { consultar, preparar })).toMatchObject({ decision: 'dudar', motivo: 'respuesta_invalida' });
  });
});

describe('bandera y clave del clasificador rápido', () => {
  it('apagado por defecto; la clave es opcional y el arranque no falla sin ella', () => {
    const e = leerEnv({ USE_FAKES: '1', JEV_CLASIFICADOR: '1' });
    expect(e.JEV_CLASIFICADOR).toBe(true);
    expect(e.TYPESAFE_API_KEY).toBeUndefined();
    expect(leerEnv({ USE_FAKES: '1' }).JEV_CLASIFICADOR).toBe(false);
  });

  it.each([
    [{}, false],
    [{ TYPESAFE_API_KEY: 'clave' }, false],
    [{ JEV_CLASIFICADOR: '1' }, false],
    [{ JEV_CLASIFICADOR: '1', TYPESAFE_API_KEY: '   ' }, false],
    [{ JEV_CLASIFICADOR: '0', TYPESAFE_API_KEY: 'clave' }, false],
    [{ JEV_CLASIFICADOR: '1', TYPESAFE_API_KEY: 'clave' }, true],
    [{ JEV_CLASIFICADOR: 'true', TYPESAFE_API_KEY: 'clave' }, true],
  ])('%o → %s', (fuente, activo) => {
    expect(jevClasificadorActivo(fuente)).toBe(activo);
  });

  it('sin clave no se llama nunca a Jev: clasifica Claude', async () => {
    const hacerFetch = vi.fn(async () => Response.json(respuestaJevFalsa('pase_de_abordar', 0.99)));
    const jev = opcionesJevDeEntorno({ JEV_CLASIFICADOR: '1' }, hacerFetch);
    expect(jev).toBeNull();
    const claude = vi.fn(async () => CLAUDE);
    const r = await clasificarConRapido({ imagen }, { jev, claude, registrar: () => {} });
    expect(r).toEqual({ clasificacion: CLAUDE, decision: null });
    expect(hacerFetch).not.toHaveBeenCalled();
  });

  it('con bandera y clave, la consulta usa esa clave', async () => {
    const hacerFetch = vi.fn(async () => Response.json(respuestaJevFalsa('pase_de_abordar', 0.99)));
    const jev = opcionesJevDeEntorno({ JEV_CLASIFICADOR: '1', TYPESAFE_API_KEY: ' clave-real ' }, hacerFetch);
    await decidirConJev(imagen, { ...jev!, preparar });
    expect(hacerFetch).toHaveBeenCalledOnce();
    const init = (hacerFetch.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer clave-real');
  });
});
