// Repositorio en Redis. Corre siempre contra el Redis simulado; con PRUEBA_REDIS_REAL=1 corre además
// contra Upstash (lee KV_REST_API_URL y KV_REST_API_TOKEN de .env.local), que es donde se prueban los guiones Lua.
import { afterAll, describe, expect, it } from 'vitest';
import { CorridaObsoleta, ErrorReclamo, TransicionInvalida, type RepositorioCasos } from '@/contracts';
import { casoEjemploEnviado, resultadoEjemplo } from '@/fakes';
import { crearAlmacenMemoria, crearAlmacenUpstash, crearRepositorioRedis, type AlmacenRedis } from '@/services';
import type { AlmacenMemoria } from '@/services/redis/almacenMemoria';

const nuevo = {
  persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
  pais: 'MX' as const,
  relatoEscrito: 'Compré una pantalla y dejó de encender.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1, 2, 3, 250]) },
  audio: { mime: 'audio/webm', bytes: new Uint8Array([4, 5]) },
};

type Banco = {
  almacen: AlmacenRedis;
  repo: RepositorioCasos;
  /** Otra instancia sobre el mismo Redis: otra función de Vercel. */
  otraInstancia: () => RepositorioCasos;
  avanzar: (segundos: number) => void;
  vencerCandadoCorrida: () => Promise<void>;
  vencerCandadoEnvio: () => Promise<void>;
  /** Cuántas escrituras del caso se confirmaron. */
  confirmadas: () => number;
};

const T0 = Date.parse('2026-12-12T15:00:00.000Z');

function contar(almacen: AlmacenRedis): { almacen: AlmacenRedis; confirmadas: () => number } {
  let n = 0;
  return {
    confirmadas: () => n,
    almacen: {
      ...almacen,
      async ejecutar(guion, claves, args) {
        const r = await almacen.ejecutar(guion, claves, args);
        if (guion === 'confirmar' && r === 'ok') n += 1;
        return r;
      },
    },
  };
}

function bancoSimulado(): Banco {
  let ms = T0;
  const ahora = () => new Date(ms);
  const { almacen, confirmadas } = contar(crearAlmacenMemoria(ahora));
  const avanzar = (segundos: number) => { ms += segundos * 1000; };
  return {
    almacen,
    repo: crearRepositorioRedis(almacen, { ahora }),
    otraInstancia: () => crearRepositorioRedis(almacen, { ahora }),
    avanzar,
    vencerCandadoCorrida: async () => avanzar(151),
    vencerCandadoEnvio: async () => avanzar(61),
    confirmadas,
  };
}

const usarReal = process.env.PRUEBA_REDIS_REAL === '1';
const prefijoReal = `prueba:${Date.now().toString(36)}:`;
const idsReales: string[] = [];
let almacenReal: AlmacenRedis | null = null;

function bancoReal(): Banco {
  if (!almacenReal) {
    try {
      process.loadEnvFile('.env.local');
    } catch { /* las variables pueden venir del entorno */ }
    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error('Faltan KV_REST_API_URL o KV_REST_API_TOKEN');
    almacenReal = crearAlmacenUpstash({ url, token });
  }
  let ms = T0;
  const ahora = () => new Date(ms);
  const { almacen, confirmadas } = contar(almacenReal);
  const opciones = { ahora, prefijo: prefijoReal, venceCandadoCorridaMs: 1500, venceCandadoEnvioMs: 1500 };
  const repo = crearRepositorioRedis(almacen, opciones);
  const esperar = () => new Promise<void>(r => setTimeout(r, 1700));
  return {
    almacen,
    repo: { ...repo, crear: async d => { const c = await repo.crear(d); idsReales.push(c.id); return c; } },
    otraInstancia: () => crearRepositorioRedis(almacen, opciones),
    avanzar: segundos => { ms += segundos * 1000; },
    vencerCandadoCorrida: esperar,
    vencerCandadoEnvio: esperar,
    confirmadas,
  };
}

afterAll(async () => {
  if (!almacenReal) return;
  const sufijos = ['', ':boleta', ':audio', ':eventos', ':candado:corrida', ':candado:envio'];
  await almacenReal.del(...idsReales.flatMap(id => sufijos.map(s => `${prefijoReal}caso:${id}${s}`)));
});

async function iniciar(repo: RepositorioCasos, id: string): Promise<string> {
  const r = await repo.iniciarCorrida(id);
  if (r.resultado !== 'iniciada') throw new Error(`debía iniciar, fue ${r.resultado}`);
  return r.runId;
}

/** Deja un caso en `enviado`, con el seguimiento programado para dentro de `segundos`. */
async function enviado(b: Banco, segundos: number): Promise<string> {
  const { id } = await b.repo.crear(nuevo);
  const runId = await iniciar(b.repo, id);
  await b.repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
  const ejemplo = casoEjemploEnviado();
  await b.repo.guardar(id, {
    estado: 'enviado',
    envio: ejemplo.envio,
    seguimiento: { ...ejemplo.seguimiento!, programadoPara: new Date(T0 + segundos * 1000).toISOString() },
  });
  return id;
}

const bancos: [string, () => Banco][] = [['Redis simulado', bancoSimulado]];
if (usarReal) bancos.push(['Upstash real', bancoReal]);

describe.each(bancos)('repositorio en Redis · %s', (_nombre, crearBanco) => {
  it('crea el caso en recibido y lo lee igual', async () => {
    const { repo } = crearBanco();
    const creado = await repo.crear(nuevo);
    expect(creado).toMatchObject({ estado: 'recibido', corridas: 0, runId: null, tieneAudio: true, persona: nuevo.persona });
    expect(creado.id).toHaveLength(21);
    expect(await repo.leer(creado.id)).toEqual(creado);
    expect(await repo.leer('no-existe')).toBeNull();
    await expect(repo.iniciarCorrida('no-existe')).rejects.toMatchObject({ codigo: 'CASO_NO_EXISTE' });
    await expect(repo.guardar('no-existe', {})).rejects.toBeInstanceOf(ErrorReclamo);
  });

  it('iniciarCorrida concurrente entrega una sola corrida', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const otra = b.otraInstancia();
    const resultados = await Promise.all([
      b.repo.iniciarCorrida(id), otra.iniciarCorrida(id), b.repo.iniciarCorrida(id), otra.iniciarCorrida(id), b.repo.iniciarCorrida(id),
    ]);
    expect(resultados.filter(r => r.resultado === 'iniciada')).toHaveLength(1);
    expect(resultados.filter(r => r.resultado === 'en_curso')).toHaveLength(4);
    expect(new Set(resultados.map(r => ('runId' in r ? r.runId : null))).size).toBe(1);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', corridas: 1 });
  });

  it('una escritura con runId viejo lanza CorridaObsoleta', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const primera = await iniciar(b.repo, id);
    await b.repo.agregarEvento(id, primera, { tipo: 'caso.estado', estado: 'procesando' });

    await b.vencerCandadoCorrida(); // la función murió
    // Con el candado vencido, la corrida vieja ya no escribe aunque nadie haya iniciado otra.
    await expect(b.repo.agregarEvento(id, primera, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);

    const segunda = await iniciar(b.repo, id);
    expect(segunda).not.toBe(primera);
    expect(await b.repo.leerEventos(id)).toEqual([]); // borra los eventos previos

    await expect(b.repo.agregarEvento(id, primera, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(b.repo.guardarEnCorrida(id, primera, { relato: null })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(b.repo.cerrarCorrida(id, primera, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() }))
      .rejects.toBeInstanceOf(CorridaObsoleta);
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId: segunda });
    expect(await b.repo.leer(id)).toMatchObject({ corridas: 2, runId: segunda, estado: 'procesando', carta: null });
    expect(await b.repo.leerEventos(id)).toEqual([]);
  });

  it('cerrarCorrida guarda resultado, estado y eventos terminales en un solo paso, y libera el candado', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const runId = await iniciar(b.repo, id);
    await b.repo.agregarEvento(id, runId, { tipo: 'caso.estado', estado: 'procesando' });
    await b.repo.agregarEvento(id, runId, { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' });

    const cerrado = await b.repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
    expect(cerrado).toMatchObject({ estado: 'listo_para_aprobar', runId, error: null, corridas: 1 });
    expect(cerrado.carta).not.toBeNull();
    expect(await b.repo.leer(id)).toEqual(cerrado);

    const eventos = await b.repo.leerEventos(id);
    expect(eventos.map(e => [e.seq, e.tipo])).toEqual([[1, 'caso.estado'], [2, 'agente.inicio'], [3, 'caso.estado'], [4, 'caso.listo']]);
    expect(eventos[2]).toMatchObject({ estado: 'listo_para_aprobar', runId });
    expect(eventos.every(e => e.runId === runId && typeof e.ts === 'string')).toBe(true);
    // Lectura para el sondeo: solo lo posterior a `desde`, con el mismo `seq`.
    expect((await b.repo.leerEventos(id, 2)).map(e => [e.seq, e.tipo])).toEqual([[3, 'caso.estado'], [4, 'caso.listo']]);
    expect(await b.repo.leerEventos(id, 4)).toEqual([]);

    // Después del cierre no entra nada más de esa corrida.
    await expect(b.repo.agregarEvento(id, runId, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(b.repo.guardarEnCorrida(id, runId, { relato: null })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(b.repo.cerrarCorrida(id, runId, {
      estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'x', agente: null },
    })).rejects.toBeInstanceOf(CorridaObsoleta);
    expect((await b.repo.leerEventos(id)).map(e => e.tipo)).not.toContain('caso.error');
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'ya_lista' });
  });

  it('dos cierres simultáneos: gana uno solo y no se mezclan los eventos terminales', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const runId = await iniciar(b.repo, id);
    const error = { codigo: 'TIEMPO_AGOTADO' as const, mensaje: 'Nos demoramos más de la cuenta.', agente: null };
    const cierres = await Promise.allSettled([
      b.repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() }),
      b.otraInstancia().cerrarCorrida(id, runId, { estado: 'error', error }),
    ]);
    expect(cierres.filter(c => c.status === 'fulfilled')).toHaveLength(1);
    const perdedor = cierres.find(c => c.status === 'rejected');
    expect(perdedor?.status === 'rejected' && perdedor.reason).toBeInstanceOf(CorridaObsoleta);
    const caso = await b.repo.leer(id);
    const tipos = (await b.repo.leerEventos(id)).map(e => e.tipo);
    if (caso?.estado === 'listo_para_aprobar') expect(tipos).toEqual(['caso.estado', 'caso.listo']);
    else expect(tipos).toEqual(['caso.error']);
  });

  it('si el cierre falla no queda ningún evento terminal ni cambio; después se puede cerrar en error', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const runId = await iniciar(b.repo, id);
    await b.repo.agregarEvento(id, runId, { tipo: 'caso.estado', estado: 'procesando' });

    const incompleto = { ...resultadoEjemplo(), carta: null };
    await expect(b.repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: incompleto })).rejects.toThrow();
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', hechos: null, carta: null });
    expect((await b.repo.leerEventos(id)).map(e => e.tipo)).toEqual(['caso.estado']);
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId });

    const error = { codigo: 'CARTA_NO_VALIDA' as const, mensaje: 'No pudimos dejar la carta en condiciones de enviarse.', agente: 'revisor' as const };
    expect(await b.repo.cerrarCorrida(id, runId, { estado: 'error', error })).toMatchObject({ estado: 'error', error });
    const eventos = await b.repo.leerEventos(id);
    expect(eventos.map(e => e.tipo)).toEqual(['caso.estado', 'caso.error']);
    expect(eventos[1]).toMatchObject({ seq: 2, codigo: 'CARTA_NO_VALIDA', texto: error.mensaje });
    expect((await b.repo.iniciarCorrida(id)).resultado).toBe('iniciada'); // el candado quedó libre
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', corridas: 2, error: null });
  });

  it('la cuarta corrida de un caso se rechaza', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const error = { codigo: 'BOLETA_ILEGIBLE' as const, mensaje: 'No pudimos leer el ticket.', agente: 'lector' as const };
    for (let i = 0; i < 3; i += 1) {
      const runId = await iniciar(b.repo, id);
      await b.repo.cerrarCorrida(id, runId, { estado: 'error', error });
    }
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'sin_reintentos' });
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'error', corridas: 3 });
  });

  it('dos agentes que guardan a la vez no se pisan', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const runId = await iniciar(b.repo, id);
    const r = resultadoEjemplo();
    await Promise.all([
      b.repo.guardarEnCorrida(id, runId, { relato: r.relato }),
      b.otraInstancia().guardarEnCorrida(id, runId, { boleta: r.boleta }),
      b.repo.guardarEnCorrida(id, runId, { hechos: r.hechos }),
      b.repo.agregarEvento(id, runId, { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' }),
      b.repo.agregarEvento(id, runId, { tipo: 'agente.inicio', agente: 'escucha', texto: 'Entendiendo lo que contaste' }),
    ]);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', relato: r.relato, boleta: r.boleta, hechos: r.hechos });
    expect((await b.repo.leerEventos(id)).map(e => e.seq)).toEqual([1, 2]);
  });

  it('cerrarCorrida es la única vía para salir de procesando; las transiciones inválidas se rechazan', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    await expect(b.repo.guardar(id, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar(id, { estado: 'resuelto' })).rejects.toBeInstanceOf(TransicionInvalida);

    const runId = await iniciar(b.repo, id);
    const completo = { ...resultadoEjemplo(), estado: 'listo_para_aprobar' as const };
    await expect(b.repo.guardarEnCorrida(id, runId, completo)).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardarEnCorrida(id, runId, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar(id, completo)).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar(id, { estado: 'error' })).rejects.toBeInstanceOf(TransicionInvalida);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', carta: null });

    await b.repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
    // Sin envío registrado no se puede pasar a `enviado` (invariante del caso), ni saltarse pasos.
    await expect(b.repo.guardar(id, { estado: 'enviado' })).rejects.toThrow();
    await expect(b.repo.guardar(id, { estado: 'escalado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar(id, { estado: 'procesando' })).rejects.toBeInstanceOf(TransicionInvalida);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: null });
  });

  it('guardar no deja cambiar id, runId, corridas ni creadoEn', async () => {
    const b = crearBanco();
    const creado = await b.repo.crear(nuevo);
    b.avanzar(5);
    const guardado = await b.repo.guardar(creado.id, { id: 'otro', runId: 'run_falso', corridas: 9, creadoEn: '2020-01-01T00:00:00.000Z' });
    expect(guardado).toMatchObject({ id: creado.id, runId: null, corridas: 0, creadoEn: creado.creadoEn });
    expect(guardado.actualizadoEn).not.toBe(creado.actualizadoEn);
  });

  it('la transición perezosa a toca_seguimiento ocurre una sola vez', async () => {
    const b = crearBanco();
    const id = await enviado(b, 60);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'enviado' });

    b.avanzar(61);
    const antes = b.confirmadas();
    const otra = b.otraInstancia();
    const lecturas = await Promise.all([b.repo.leer(id), otra.leer(id), b.repo.leer(id), otra.leer(id), b.repo.leer(id)]);
    expect(lecturas.every(c => c?.estado === 'toca_seguimiento')).toBe(true);
    expect(new Set(lecturas.map(c => c?.actualizadoEn)).size).toBe(1);
    expect(b.confirmadas() - antes).toBe(1);

    b.avanzar(10);
    await b.repo.leer(id);
    expect(b.confirmadas() - antes).toBe(1);
    // Y desde ahí la persona responde.
    expect(await b.repo.guardar(id, { estado: 'escalado' })).toMatchObject({ estado: 'escalado' });
  });

  it('el candado de envío es exclusivo, vence, y solo lo suelta quien lo tomó', async () => {
    const b = crearBanco();
    const { id } = await b.repo.crear(nuevo);
    const otra = b.otraInstancia();
    const tomas = await Promise.all([b.repo.tomarCandadoEnvio(id), otra.tomarCandadoEnvio(id), b.repo.tomarCandadoEnvio(id)]);
    const ganadores = tomas.filter((t): t is string => t !== null);
    expect(ganadores).toHaveLength(1);
    await b.repo.soltarCandadoEnvio(id, ganadores[0]!);

    const mio = await b.repo.tomarCandadoEnvio(id);
    expect(mio).toEqual(expect.any(String));
    expect(mio).not.toBe(ganadores[0]); // cada adquisición tiene su token
    expect(await otra.tomarCandadoEnvio(id)).toBeNull();
    await otra.soltarCandadoEnvio(id, 'token-de-otro'); // no es suyo: no lo suelta
    await otra.soltarCandadoEnvio(id, ganadores[0]!);   // un token viejo tampoco
    expect(await otra.tomarCandadoEnvio(id)).toBeNull();

    await b.vencerCandadoEnvio();
    const suyo = await otra.tomarCandadoEnvio(id);
    expect(suyo).toEqual(expect.any(String));
    await b.repo.soltarCandadoEnvio(id, mio!); // el suyo ya venció: no suelta el de la otra petición
    expect(await b.repo.tomarCandadoEnvio(id)).toBeNull();
    await otra.soltarCandadoEnvio(id, suyo!);
    const final = await b.repo.tomarCandadoEnvio(id);
    expect(final).toEqual(expect.any(String));
    await b.repo.soltarCandadoEnvio(id, final!);
  });

  it('en una sola instancia: A vence, B readquiere, y el soltar de A no deja entrar a C', async () => {
    const { repo, vencerCandadoEnvio } = crearBanco();
    const { id } = await repo.crear(nuevo);
    const a = await repo.tomarCandadoEnvio(id);
    expect(a).toEqual(expect.any(String));
    await vencerCandadoEnvio(); // A se demoró más de 60 s
    const b = await repo.tomarCandadoEnvio(id);
    expect(b).toEqual(expect.any(String));
    expect(b).not.toBe(a);

    await repo.soltarCandadoEnvio(id, a!); // A termina tarde y suelta con SU token
    expect(await repo.tomarCandadoEnvio(id)).toBeNull(); // C no entra: el candado sigue siendo de B
    await repo.soltarCandadoEnvio(id, a!); // repetirlo tampoco
    expect(await repo.tomarCandadoEnvio(id)).toBeNull();

    await repo.soltarCandadoEnvio(id, b!);
    const c = await repo.tomarCandadoEnvio(id);
    expect(c).toEqual(expect.any(String));
    await repo.soltarCandadoEnvio(id, c!);
    await expect(repo.tomarCandadoEnvio('no-existe')).rejects.toMatchObject({ codigo: 'CASO_NO_EXISTE' });
  });

  it('guarda la boleta y borra el audio', async () => {
    const { repo } = crearBanco();
    const { id } = await repo.crear(nuevo);
    expect(await repo.leerBoleta(id)).toEqual({ mime: 'image/png', bytes: nuevo.boleta.bytes });
    expect(await repo.leerAudio(id)).toEqual({ mime: 'audio/webm', bytes: nuevo.audio.bytes });
    await repo.borrarAudio(id);
    expect(await repo.leerAudio(id)).toBeNull();
    expect(await repo.leerBoleta('no-existe')).toBeNull();
    expect(await repo.leerEventos('no-existe')).toEqual([]);
  });
});

describe('repositorio en Redis · claves y vencimientos', () => {
  const DIA = 86_400_000;

  it('usa las claves de la spec y sus vencimientos', async () => {
    let ms = T0;
    const ahora = () => new Date(ms);
    const almacen: AlmacenMemoria = crearAlmacenMemoria(ahora);
    const repo = crearRepositorioRedis(almacen, { ahora });
    const { id } = await repo.crear(nuevo);
    expect(almacen.claves().sort()).toEqual([`caso:${id}`, `caso:${id}:audio`, `caso:${id}:boleta`]);
    expect(almacen.restante(`caso:${id}`)).toBe(14 * DIA);
    expect(almacen.restante(`caso:${id}:boleta`)).toBe(14 * DIA);
    expect(almacen.restante(`caso:${id}:audio`)).toBe(3_600_000);
    // El caso guardado no lleva la imagen ni el audio.
    expect(await almacen.get(`caso:${id}`)).not.toContain('base64');

    ms += DIA;
    const runId = await iniciar(repo, id);
    await repo.agregarEvento(id, runId, { tipo: 'caso.estado', estado: 'procesando' });
    await repo.tomarCandadoEnvio(id);
    expect(almacen.restante(`caso:${id}:candado:corrida`)).toBe(150_000);
    expect(almacen.restante(`caso:${id}:candado:envio`)).toBe(60_000);
    // Escribir no renueva los 14 días; los eventos vencen junto con el caso.
    expect(almacen.restante(`caso:${id}`)).toBe(13 * DIA);
    expect(almacen.restante(`caso:${id}:eventos`)).toBe(13 * DIA);
    expect(await repo.leerAudio(id)).toBeNull(); // pasó más de una hora

    await repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
    expect(almacen.claves()).not.toContain(`caso:${id}:candado:corrida`);
    expect(almacen.restante(`caso:${id}`)).toBe(13 * DIA);

    ms += 13 * DIA;
    expect(await repo.leer(id)).toBeNull();
    expect(await repo.leerEventos(id)).toEqual([]);
    expect(await repo.leerBoleta(id)).toBeNull();
  });

  it('si el caso vence durante la corrida, no queda una lista de eventos sin vencimiento', async () => {
    let ms = T0;
    const ahora = () => new Date(ms);
    const almacen: AlmacenMemoria = crearAlmacenMemoria(ahora);
    const repo = crearRepositorioRedis(almacen, { ahora });
    const { id } = await repo.crear(nuevo);

    // La corrida empieza 10 s antes de que venza el caso.
    ms += 14 * DIA - 10_000;
    const runId = await iniciar(repo, id);
    await repo.agregarEvento(id, runId, { tipo: 'caso.estado', estado: 'procesando' });
    expect(almacen.restante(`caso:${id}:eventos`)).toBe(10_000); // vence con el caso, nunca después

    // El caso y sus eventos vencen; el candado de corrida (150 s) sigue vivo.
    ms += 11_000;
    expect(await almacen.get(`caso:${id}:candado:corrida`)).toBe(runId);
    expect(await almacen.get(`caso:${id}`)).toBeNull();
    await expect(repo.agregarEvento(id, runId, { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' }))
      .rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(repo.guardarEnCorrida(id, runId, { relato: null })).rejects.toMatchObject({ codigo: 'CASO_NO_EXISTE' });
    await expect(repo.cerrarCorrida(id, runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() }))
      .rejects.toMatchObject({ codigo: 'CASO_NO_EXISTE' });

    // No quedó nada del caso, y lo único vivo (el candado) tiene vencimiento.
    expect(almacen.claves()).toEqual([`caso:${id}:candado:corrida`]);
    expect(await repo.leerEventos(id)).toEqual([]);
    ms += 150_000;
    expect(almacen.claves()).toEqual([]);
  });

  it('los guiones no escriben eventos sobre un caso sin vencimiento', async () => {
    const almacen = crearAlmacenMemoria(() => new Date(T0));
    await almacen.set('caso:x', '{}');
    await almacen.set('caso:x:candado:corrida', 'run_1', { px: 150_000 });
    const claves = ['caso:x', 'caso:x:candado:corrida', 'caso:x:eventos'];
    expect(await almacen.ejecutar('evento', ['caso:x:candado:corrida', 'caso:x:eventos', 'caso:x'], ['run_1', '{}'])).toBe('obsoleta');
    expect(await almacen.ejecutar('confirmar', claves, ['{}', '{"a":1}', 'run_1', '1', '{}'])).toBe('obsoleta');
    expect(await almacen.get('caso:x')).toBe('{}'); // tampoco escribió el caso ni soltó el candado
    expect(await almacen.get('caso:x:candado:corrida')).toBe('run_1');
    expect(almacen.claves()).not.toContain('caso:x:eventos');
  });
});
