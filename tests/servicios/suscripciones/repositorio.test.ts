import { describe, expect, it } from 'vitest';
import { CorridaObsoleta, DIAS_VIDA_SUSCRIPCION, ErrorReclamo, Suscripcion, TransicionInvalida } from '@/contracts';
import { PERSONA_EJEMPLO, resultadoSuscripcionEjemplo } from '@/fakes';
import { crearRepositorioRedis } from '@/services';
import { CAPTURA, PASO, T0, crearBancoSuscripciones } from './ayudas';

const MS_45_DIAS = DIAS_VIDA_SUSCRIPCION * 86_400_000;

describe('repositorio de suscripciones en Redis', () => {
  it('crear: registro en recibido, con venceEn a 45 días y la captura guardada', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.crear();
    expect(() => Suscripcion.parse(s)).not.toThrow();
    expect(s).toMatchObject({
      estado: 'recibido', runId: null, corridas: 0, persona: PERSONA_EJEMPLO, fechaCobroManual: null,
      creadoEn: new Date(T0).toISOString(), venceEn: new Date(T0 + MS_45_DIAS).toISOString(),
      lectura: null, datos: null, canal: null, solicitud: null, aviso: null, decision: null, error: null,
    });
    expect(await b.repo.leer(s.id)).toEqual(s);
    expect(await b.repo.leerCaptura(s.id)).toEqual(CAPTURA);
    expect(await b.repo.leer('no-existe')).toBeNull();
    expect(await b.repo.leerCaptura('no-existe')).toBeNull();
    expect(await b.repo.leerEventos('no-existe')).toEqual([]);
  });

  it('todas las claves llevan el prefijo sus: y no chocan con las de reclamos', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.vigilando();
    await b.repo.tomarCandadoEnvio(s.id);
    await b.repo.registrarAvisoProgramado(s.id);
    expect(b.almacen.claves().sort()).toEqual([
      `sus:${s.id}`, `sus:${s.id}:candado:envio`, `sus:${s.id}:captura`, `sus:${s.id}:eventos`, 'sus:avisos:1', 'sus:avisos:seq',
    ].sort());
    // Un caso de reclamos en el mismo Redis, incluso con el mismo id, es otra clave.
    const casos = crearRepositorioRedis(b.almacen, { ahora: b.ahora, nuevoId: () => s.id });
    await casos.crear({
      persona: PERSONA_EJEMPLO, pais: 'MX', relatoEscrito: 'La pantalla dejó de encender a las dos semanas.',
      boleta: CAPTURA, audio: null,
    });
    expect(await casos.leer(s.id)).toMatchObject({ estado: 'recibido' });
    expect(await b.repo.leer(s.id)).toMatchObject({ estado: 'vigilando' });
  });

  it('vencimiento absoluto: registro, captura y eventos comparten el fijado al crear y ninguna escritura lo cambia', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const restante = () => ({
      registro: b.almacen.restante(`sus:${id}`),
      captura: b.almacen.restante(`sus:${id}:captura`),
      eventos: b.almacen.restante(`sus:${id}:eventos`),
    });
    expect(restante()).toEqual({ registro: MS_45_DIAS, captura: MS_45_DIAS, eventos: null });

    // Cada tipo de escritura, con el reloj avanzando entre una y otra.
    let transcurrido = 0;
    const pasar = (segundos: number) => { b.avanzar(segundos); transcurrido += segundos * 1000; };
    const igual = () => {
      const r = restante();
      expect(r.registro).toBe(MS_45_DIAS - transcurrido);
      expect(r.captura).toBe(MS_45_DIAS - transcurrido);
      if (r.eventos !== null) expect(r.eventos).toBe(MS_45_DIAS - transcurrido);
    };

    pasar(3600);
    const corrida = await b.repo.iniciarCorrida(id, { fechaCobroManual: '2026-12-19' });
    if (corrida.resultado !== 'iniciada') throw new Error('no inició');
    igual();
    pasar(10);
    await b.repo.agregarEvento(id, corrida.runId, PASO);
    expect(restante().eventos).toBe(MS_45_DIAS - transcurrido);
    pasar(30);
    await b.repo.cerrarCorrida(id, corrida.runId, {
      estado: 'vigilando', cambios: resultadoSuscripcionEjemplo({ id, cierre: b.ahora(), segundosAviso: 60 }),
    });
    igual();
    pasar(86_400);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'toca_decidir' }); // la transición perezosa escribe
    igual();
    pasar(5 * 86_400);
    const s = (await b.repo.leer(id))!;
    await b.repo.guardar(id, {
      estado: 'mantenida',
      aviso: { ...s.aviso!, correo: { ...s.aviso!.correo!, estado: 'cancelado' } },
      decision: { opcion: 'mantener', en: b.ahora().toISOString(), para: null, asunto: null, correo: null },
    });
    igual();
    const token = await b.repo.tomarCandadoEnvio(id);
    await b.repo.soltarCandadoEnvio(id, token!);
    await b.repo.registrarAvisoProgramado(id);
    igual();
    expect((await b.repo.leer(id))!.venceEn).toBe(new Date(T0 + MS_45_DIAS).toISOString());

    // Al cumplirse los 45 días desaparece todo a la vez.
    b.avanzar((MS_45_DIAS - transcurrido) / 1000);
    expect(await b.repo.leer(id)).toBeNull();
    expect(await b.repo.leerCaptura(id)).toBeNull();
    expect(await b.repo.leerEventos(id)).toEqual([]);
    expect(b.almacen.claves().filter(c => c.startsWith(`sus:${id}`))).toEqual([]);
  });

  it('con latencia en cada operación de Redis, registro, captura y eventos desaparecen juntos exactamente en venceEn', async () => {
    const b = crearBancoSuscripciones();
    // Cada orden a Redis tarda 250 ms: el reloj avanza ANTES de que la orden se ejecute, también durante `crear`.
    const LATENCIA_MS = 250;
    for (const operacion of ['get', 'set', 'del', 'lrange', 'ejecutar'] as const) {
      const real = b.almacen[operacion].bind(b.almacen) as (...a: unknown[]) => Promise<unknown>;
      (b.almacen as unknown as Record<string, unknown>)[operacion] = async (...a: unknown[]) => {
        b.avanzar(LATENCIA_MS / 1000);
        return real(...a);
      };
    }
    const vence = T0 + MS_45_DIAS; // creadoEn + 45 días: el reloj marcaba T0 cuando empezó `crear`

    const s = await b.crear();
    expect(s.venceEn).toBe(new Date(vence).toISOString());
    expect(b.ahora().getTime()).toBeGreaterThan(T0); // el reloj avanzó durante crear
    const fin = (c: string) => b.ahora().getTime() + (b.almacen.restante(c) ?? Number.NaN);
    expect(fin(`sus:${s.id}`)).toBe(vence);
    expect(fin(`sus:${s.id}:captura`)).toBe(vence);

    // Una corrida completa, con eventos, también con latencia en cada paso.
    const corrida = await b.repo.iniciarCorrida(s.id);
    if (corrida.resultado !== 'iniciada') throw new Error('no inició');
    await b.repo.agregarEvento(s.id, corrida.runId, PASO);
    await b.repo.cerrarCorrida(s.id, corrida.runId, {
      estado: 'vigilando', cambios: resultadoSuscripcionEjemplo({ id: s.id, cierre: b.ahora(), segundosAviso: 60 }),
    });
    b.avanzar(3600);
    expect(await b.repo.leer(s.id)).toMatchObject({ estado: 'toca_decidir' });
    for (const c of [`sus:${s.id}`, `sus:${s.id}:captura`, `sus:${s.id}:eventos`]) expect(fin(c)).toBe(vence);

    // Un milisegundo antes de venceEn existe todo; en venceEn, nada. (Aquí se mira el almacén sin latencia.)
    const claves = () => b.almacen.claves().filter(c => c.startsWith(`sus:${s.id}`)).sort();
    b.avanzar((vence - 1 - b.ahora().getTime()) / 1000);
    expect(b.ahora().getTime()).toBe(vence - 1);
    expect(claves()).toEqual([`sus:${s.id}`, `sus:${s.id}:captura`, `sus:${s.id}:eventos`]);
    b.avanzar(0.001);
    expect(b.ahora().getTime()).toBe(vence);
    expect(claves()).toEqual([]);
    expect(await b.repo.leer(s.id)).toBeNull();
    expect(await b.repo.leerCaptura(s.id)).toBeNull();
    expect(await b.repo.leerEventos(s.id)).toEqual([]);
  });

  it('crear es atómico: si el guion falla no queda ni registro ni captura', async () => {
    const b = crearBancoSuscripciones();
    const real = b.almacen.ejecutar.bind(b.almacen);
    b.almacen.ejecutar = async (guion, claves, args) => {
      if (guion === 'crearJuntas') throw new Error('Redis no respondió');
      return real(guion, claves, args);
    };
    await expect(b.crear()).rejects.toThrow('Redis no respondió');
    expect(b.almacen.claves()).toEqual([]);
  });

  it('una escritura no puede cambiar id, runId, corridas, creadoEn ni venceEn', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.vigilando();
    const despues = await b.repo.guardar(s.id, {
      id: 'otro', runId: 'otra', corridas: 9, creadoEn: '2020-01-01T00:00:00.000Z', venceEn: '2099-01-01T00:00:00.000Z',
    });
    expect(despues).toMatchObject({ id: s.id, runId: s.runId, corridas: 1, creadoEn: s.creadoEn, venceEn: s.venceEn });
  });

  it('iniciarCorrida: iniciada, en_curso, ya_lista y sin_reintentos; guarda la fecha manual en el mismo paso', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const primera = await b.repo.iniciarCorrida(id, { fechaCobroManual: '2026-12-20' });
    expect(primera.resultado).toBe('iniciada');
    const runId = primera.resultado === 'iniciada' ? primera.runId : '';
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', runId, corridas: 1, fechaCobroManual: '2026-12-20', error: null });
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId });

    // Tres corridas como máximo.
    const error = { codigo: 'FALTA_FECHA_COBRO' as const, mensaje: 'No encontramos la fecha del cobro.', agente: null };
    await b.repo.cerrarCorrida(id, runId, { estado: 'error', error });
    for (let corrida = 2; corrida <= 3; corrida += 1) {
      const r = await b.repo.iniciarCorrida(id);
      if (r.resultado !== 'iniciada') throw new Error('no inició');
      // Sin fecha nueva se conserva la anterior.
      expect(await b.repo.leer(id)).toMatchObject({ corridas: corrida, fechaCobroManual: '2026-12-20' });
      await b.repo.cerrarCorrida(id, r.runId, { estado: 'error', error });
    }
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'sin_reintentos' });

    const lista = await b.vigilando();
    expect(await b.repo.iniciarCorrida(lista.id)).toEqual({ resultado: 'ya_lista' });
    await expect(b.repo.iniciarCorrida('no-existe')).rejects.toMatchObject({ codigo: 'SUSCRIPCION_NO_EXISTE' });
  });

  it('diez iniciarCorrida a la vez: una sola corrida', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const resultados = await Promise.all(Array.from({ length: 10 }, () => b.repo.iniciarCorrida(id)));
    expect(resultados.filter(r => r.resultado === 'iniciada')).toHaveLength(1);
    expect(resultados.filter(r => r.resultado === 'en_curso')).toHaveLength(9);
    expect(await b.repo.leer(id)).toMatchObject({ corridas: 1 });
  });

  it('cerrarCorrida deja estado y aviso en el mismo paso, agrega solo caso.listo y suelta el candado', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const corrida = await b.repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('no inició');
    await b.repo.agregarEvento(id, corrida.runId, { tipo: 'caso.estado', estado: 'procesando' });
    await b.repo.agregarEvento(id, corrida.runId, PASO);
    b.avanzar(40);
    const cambios = resultadoSuscripcionEjemplo({ id, cierre: b.ahora() });
    const s = await b.repo.cerrarCorrida(id, corrida.runId, { estado: 'vigilando', cambios });

    expect(s).toMatchObject({ estado: 'vigilando', error: null, aviso: { correo: { estado: 'pendiente', clave: `aviso-sus:${id}` } } });
    expect(await b.repo.leer(id)).toEqual(s);
    const eventos = await b.repo.leerEventos(id);
    expect(eventos.map(e => [e.seq, e.tipo])).toEqual([[1, 'caso.estado'], [2, 'agente.inicio'], [3, 'caso.listo']]);
    expect(eventos.every(e => e.runId === corrida.runId)).toBe(true);
    expect(await b.repo.leerEventos(id, 2)).toEqual([eventos[2]]);
    expect(b.almacen.claves()).not.toContain(`sus:${id}:candado:corrida`);
  });

  it('un cierre que no cumple los invariantes no escribe nada', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const corrida = await b.repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('no inició');
    const { aviso: _aviso, ...sinAviso } = resultadoSuscripcionEjemplo({ id });
    void _aviso;
    await expect(b.repo.cerrarCorrida(id, corrida.runId, { estado: 'vigilando', cambios: sinAviso })).rejects.toThrow();
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', datos: null });
    expect(await b.repo.leerEventos(id)).toEqual([]);
    expect(await b.repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId: corrida.runId });
  });

  it('una corrida obsoleta no escribe eventos ni cierra', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const vieja = await b.repo.iniciarCorrida(id);
    if (vieja.resultado !== 'iniciada') throw new Error('no inició');
    b.avanzar(151); // venció el candado de corrida
    await expect(b.repo.agregarEvento(id, vieja.runId, PASO)).rejects.toBeInstanceOf(CorridaObsoleta);
    const nueva = await b.repo.iniciarCorrida(id);
    if (nueva.resultado !== 'iniciada') throw new Error('no inició la segunda');
    await expect(b.repo.cerrarCorrida(id, vieja.runId, { estado: 'vigilando', cambios: resultadoSuscripcionEjemplo({ id }) }))
      .rejects.toBeInstanceOf(CorridaObsoleta);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'procesando', runId: nueva.runId, corridas: 2 });
    expect(await b.repo.leerEventos(id)).toEqual([]);
  });

  it('transición perezosa: la gobierna aviso.instante, ocurre una vez y no depende del correo', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.vigilando({ segundosAviso: 60, correoPermitido: false });
    expect(s.aviso).toMatchObject({ instante: new Date(T0 + 60_000).toISOString(), correo: null });
    b.avanzar(59);
    expect(await b.repo.leer(s.id)).toMatchObject({ estado: 'vigilando' });
    b.avanzar(1);
    const lecturas = await Promise.all(Array.from({ length: 5 }, () => b.repo.leer(s.id)));
    expect(lecturas.map(l => l?.estado)).toEqual(Array(5).fill('toca_decidir'));
    expect(new Set(lecturas.map(l => l?.actualizadoEn)).size).toBe(1);
  });

  it('guardar valida la tabla de transiciones y nunca escribe en procesando', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.vigilando();
    await expect(b.repo.guardar(s.id, { estado: 'recibido' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar(s.id, { estado: 'error' })).rejects.toBeInstanceOf(TransicionInvalida);
    // solicitud_enviada exige la decisión con el correo hecho: los invariantes también se comprueban.
    await expect(b.repo.guardar(s.id, { estado: 'solicitud_enviada' })).rejects.toThrow();
    expect(await b.repo.leer(s.id)).toEqual(s);

    const { id } = await b.crear();
    await b.repo.iniciarCorrida(id);
    await expect(b.repo.guardar(id, { estado: 'vigilando' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(b.repo.guardar('no-existe', {})).rejects.toBeInstanceOf(ErrorReclamo);
  });

  it('dos escrituras simultáneas de campos distintos no se pisan', async () => {
    const b = crearBancoSuscripciones();
    const s = await b.vigilando();
    const aviso = { ...s.aviso!, correo: { ...s.aviso!.correo!, en: b.ahora().toISOString() } };
    await Promise.all([b.repo.guardar(s.id, { aviso }), b.repo.guardar(s.id, { fechaCobroManual: '2026-12-19' })]);
    expect(await b.repo.leer(s.id)).toMatchObject({ aviso: { correo: { en: aviso.correo.en } }, fechaCobroManual: '2026-12-19' });
  });

  it('candado de envío: uno a la vez, con token, y vence a los 60 s', async () => {
    const b = crearBancoSuscripciones();
    const { id } = await b.crear();
    const token = await b.repo.tomarCandadoEnvio(id);
    expect(token).toEqual(expect.any(String));
    expect(await b.repo.tomarCandadoEnvio(id)).toBeNull();
    await b.repo.soltarCandadoEnvio(id, 'token-ajeno');
    expect(await b.repo.tomarCandadoEnvio(id)).toBeNull();
    b.avanzar(61);
    const otro = await b.repo.tomarCandadoEnvio(id);
    expect(otro).toEqual(expect.any(String));
    await b.repo.soltarCandadoEnvio(id, token!); // el primero ya no es dueño: no suelta el del segundo
    expect(await b.repo.tomarCandadoEnvio(id)).toBeNull();
    await b.repo.soltarCandadoEnvio(id, otro!);
    expect(await b.repo.tomarCandadoEnvio(id)).toEqual(expect.any(String));
    await expect(b.repo.tomarCandadoEnvio('no-existe')).rejects.toMatchObject({ codigo: 'SUSCRIPCION_NO_EXISTE' });
  });

  it('índice de avisos programados: en orden, sin repetidos y con vencimiento de 45 días', async () => {
    const b = crearBancoSuscripciones();
    expect(await b.repo.listarAvisosProgramados()).toEqual([]);
    await b.repo.registrarAvisoProgramado('a');
    await b.repo.registrarAvisoProgramado('b');
    await b.repo.registrarAvisoProgramado('a');
    await Promise.all(['c', 'd', 'e'].map(id => b.repo.registrarAvisoProgramado(id)));
    expect((await b.repo.listarAvisosProgramados()).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect((await b.repo.listarAvisosProgramados()).slice(0, 2)).toEqual(['a', 'b']);
    expect(b.almacen.restante('sus:avisos:seq')).toBe(MS_45_DIAS);
    expect(b.almacen.restante('sus:avisos:6')).toBe(MS_45_DIAS);
  });
});

// Con PRUEBA_REDIS_REAL=1 el guion `crearJuntas` (PXAT) corre en un Redis de verdad.
describe.runIf(process.env.PRUEBA_REDIS_REAL === '1')('repositorio de suscripciones · Redis real', () => {
  it('registro y captura quedan con el mismo vencimiento absoluto, y una corrida completa no lo cambia', async () => {
    const { crearAlmacenUpstash } = await import('@/services');
    const { crearRepositorioSuscripciones } = await import('@/services/suscripciones');
    try {
      process.loadEnvFile('.env.local');
    } catch { /* las variables pueden venir del entorno */ }
    const almacen = crearAlmacenUpstash({ url: process.env.KV_REST_API_URL ?? '', token: process.env.KV_REST_API_TOKEN ?? '' });
    const prefijo = `prueba:${Date.now().toString(36)}:`;
    const repo = crearRepositorioSuscripciones(almacen, { prefijo });
    const s = await repo.crear({ persona: PERSONA_EJEMPLO, captura: CAPTURA });
    const claves = [`${prefijo}sus:${s.id}`, `${prefijo}sus:${s.id}:captura`, `${prefijo}sus:${s.id}:eventos`];
    try {
      expect(await repo.leer(s.id)).toEqual(s);
      expect(await repo.leerCaptura(s.id)).toEqual(CAPTURA);
      const corrida = await repo.iniciarCorrida(s.id);
      if (corrida.resultado !== 'iniciada') throw new Error('no inició');
      await repo.agregarEvento(s.id, corrida.runId, PASO);
      const cerrada = await repo.cerrarCorrida(s.id, corrida.runId, {
        estado: 'vigilando', cambios: resultadoSuscripcionEjemplo({ id: s.id, cierre: new Date(), segundosAviso: 3600, hoy: '2026-12-12' }),
      });
      expect(cerrada.estado).toBe('vigilando');
      expect((await repo.leerEventos(s.id)).map(e => e.tipo)).toEqual(['agente.inicio', 'caso.listo']);

      // PEXPIRETIME (Redis 7) de las tres claves: el instante exacto de venceEn, con 2 ms de tolerancia
      // para los eventos, que copian el tiempo restante del registro dentro del guion.
      const { Redis } = await import('@upstash/redis');
      const redis = new Redis({ url: process.env.KV_REST_API_URL ?? '', token: process.env.KV_REST_API_TOKEN ?? '' });
      const [registro, captura, eventos] = await Promise.all(claves.map(c => redis.eval<string[], number>("return redis.call('PEXPIRETIME', KEYS[1])", [c], [])));
      expect(registro).toBe(Date.parse(s.venceEn));
      expect(captura).toBe(Date.parse(s.venceEn));
      expect(Math.abs(Number(eventos) - Date.parse(s.venceEn))).toBeLessThanOrEqual(2);
    } finally {
      await almacen.del(...claves, `${prefijo}sus:${s.id}:candado:corrida`);
    }
  });
});
