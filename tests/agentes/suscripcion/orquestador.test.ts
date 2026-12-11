// «Cancela a tiempo», paso 2 de N1: el orquestador con agentes simulados.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgentesSuscripcion, DetectiveSuscripcion, LectorSuscripcion } from '@/agents/suscripcion/tipos';
import { Suscripcion, type CanalCancelacion, type EventoCaso, type Fecha, type LecturaSuscripcion, type ServiciosSuscripcion } from '@/contracts';
import {
  CANAL_CANCELACION, crearCorreoConsola, crearRepositorioSuscripcionesMemoria,
} from '@/fakes';
import { eventosSuscripcionEjemplo } from '@/fakes/eventosSuscripcion';
import {
  URL_AYUDA_CINE_DEMO, URL_CANCELAR_CINE_DEMO, lecturaEjemplo, resultadoSuscripcionEjemplo,
} from '@/fakes/suscripcionEjemplo';
import { PASOS_GENERALES } from '@/legal/servicios';
import { crearProcesarSuscripcion } from '@/orchestrator/suscripcion';
import { canalDeRespaldo, comprobarCanal } from '@/orchestrator/suscripcion/respaldo';

const HOY: Fecha = '2026-12-12';
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

const lectorQue = (lectura: LecturaSuscripcion | (() => Promise<LecturaSuscripcion>)): LectorSuscripcion => async (_e, c) => {
  await c.emitir({ tipo: 'agente.paso', agente: 'lector', texto: 'Buscando el servicio, el monto y la fecha del cobro', herramienta: 'ver_imagen', enlace: null });
  return typeof lectura === 'function' ? lectura() : lectura;
};
const detectiveQue = (canal: unknown | (() => Promise<unknown>)): DetectiveSuscripcion => async (_e, c) => {
  await c.emitir({ tipo: 'agente.paso', agente: 'detective', texto: 'Revisando nuestro directorio de servicios', herramienta: 'directorio', enlace: null });
  await c.emitir({ tipo: 'agente.paso', agente: 'detective', texto: 'Abriendo la página de ayuda de Cine Demo', herramienta: 'leer_pagina', enlace: URL_AYUDA_CINE_DEMO });
  return (typeof canal === 'function' ? await (canal as () => Promise<unknown>)() : canal) as CanalCancelacion;
};

function preparar(o: { inicio?: string; repositorio?: (r: ServiciosSuscripcion['suscripciones']) => ServiciosSuscripcion['suscripciones'] } = {}) {
  const base = Date.parse(o.inicio ?? '2026-12-12T15:00:00.000Z');
  const arranque = Date.now();
  // Avanza con el reloj (también con el simulado de Vitest).
  const ahora = () => new Date(base + (Date.now() - arranque));
  const memoria = crearRepositorioSuscripcionesMemoria({ ahora });
  const suscripciones = o.repositorio ? o.repositorio(memoria) : memoria;
  const correo = crearCorreoConsola({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [PERSONA.correo], silencioso: true });
  const deps: ServiciosSuscripcion = { suscripciones, correo, limites: { permitir: async () => true } as ServiciosSuscripcion['limites'], ahora };
  const lineas: string[] = [];
  return {
    deps, memoria, lineas,
    async iniciar(fechaCobroManual?: Fecha) {
      const { id } = await memoria.crear({ persona: PERSONA, captura: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) } });
      const inicio = await memoria.iniciarCorrida(id, fechaCobroManual ? { fechaCobroManual } : undefined);
      if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
      return { id, runId: inicio.runId };
    },
    procesar(agentes: Partial<AgentesSuscripcion> = {}, extra: { puedeRecibirAviso?: (c: string) => boolean; totalMs?: number } = {}) {
      return crearProcesarSuscripcion({
        puedeRecibirAviso: extra.puedeRecibirAviso ?? (() => true),
        totalMs: extra.totalMs,
        registrar: l => lineas.push(l),
        agentes: () => ({ lector: lectorQue(lecturaEjemplo(HOY)), detective: detectiveQue(CANAL_CANCELACION), ...agentes }),
      });
    },
  };
}

const forma = (evento: { tipo: string }) => {
  const e = evento as { tipo: string; agente?: string; herramienta?: string | null; de?: string; para?: string };
  return [e.tipo, e.agente ?? (e.de ? `${e.de}→${e.para}` : ''), e.herramienta ?? ''].filter(Boolean).join(' ');
};
const textos = (eventos: EventoCaso[]) => eventos.map(e => ('texto' in e ? e.texto : e.tipo));

afterEach(() => { vi.useRealTimers(); });

describe('orquestador de suscripciones con agentes simulados', () => {
  it('caso de la demo: mismos eventos, en el mismo orden, y el mismo registro que el ejemplo de N0', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    await p.procesar()(id, runId, p.deps, {});

    const registro = (await p.memoria.leer(id))!;
    const eventos = await p.memoria.leerEventos(id);
    const esperado = resultadoSuscripcionEjemplo({ id, hoy: HOY, persona: PERSONA, cierre: p.deps.ahora() });
    const ejemplo = eventosSuscripcionEjemplo({ hoy: HOY, datos: esperado.datos, aviso: esperado.aviso });

    expect(eventos.map(forma)).toEqual(ejemplo.map(forma));
    expect(eventos.map(e => e.seq)).toEqual(eventos.map((_, i) => i + 1));
    expect(eventos.at(-1)).toMatchObject({ tipo: 'caso.listo', runId });
    expect(eventos.filter(e => e.tipo === 'caso.estado')).toHaveLength(1);
    // Los textos que arma el orquestador coinciden con los del ejemplo, salvo el motivo del descarte.
    const sinDescarte = (lista: { tipo: string }[]) => lista.map(e => ('datos' in e ? { ...e, datos: (e.datos as { etiqueta: string }[]).filter(d => d.etiqueta !== 'Descarté') } : e))
      .map(({ ...e }) => { delete (e as Record<string, unknown>).seq; delete (e as Record<string, unknown>).ts; delete (e as Record<string, unknown>).runId; return e; });
    expect(sinDescarte(eventos)).toEqual(sinDescarte(ejemplo));

    expect(Suscripcion.parse(registro)).toMatchObject({
      estado: 'vigilando', error: null, corridas: 1,
      lectura: esperado.lectura, datos: esperado.datos, canal: esperado.canal, solicitud: esperado.solicitud,
    });
    expect(registro.datos).toMatchObject({ fechaCobro: '2026-12-19' });
    // El aviso quedó pendiente en el mismo cierre que el estado.
    expect(registro.aviso).toMatchObject({
      instante: '2026-12-18T15:00:00.000Z', instanteReal: '2026-12-18T15:00:00.000Z', adelantado: false, programado: true,
      correo: { estado: 'pendiente', clave: `aviso-sus:${id}` },
    });
    expect(p.lineas.at(-1)).toMatch(/total .* vigilando$/);
  });

  it('estado y aviso se guardan en una sola escritura: no hay `guardar` ni segundo cierre', async () => {
    const llamadas: string[] = [];
    const p = preparar({
      repositorio: r => ({
        ...r,
        guardar: async (...a) => { llamadas.push('guardar'); return r.guardar(...a); },
        cerrarCorrida: async (id, runId, cierre) => {
          llamadas.push(`cerrar:${cierre.estado}:${cierre.estado === 'vigilando' ? cierre.cambios.aviso?.correo?.estado : ''}`);
          return r.cerrarCorrida(id, runId, cierre);
        },
      }),
    });
    const { id, runId } = await p.iniciar();
    await p.procesar()(id, runId, p.deps, { segundosAviso: 60 });
    expect(llamadas).toEqual(['cerrar:vigilando:pendiente']);
    const registro = (await p.memoria.leer(id))!;
    expect(registro.aviso).toMatchObject({ adelantado: true, segundosAdelanto: 60, instanteReal: '2026-12-18T15:00:00.000Z', programado: true });
    expect(Date.parse(registro.aviso!.instante) - Date.parse(registro.actualizadoEn)).toBeGreaterThanOrEqual(59_000);
  });

  it('si el correo de la persona no está permitido, el aviso se guarda sin efecto de correo', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    await p.procesar({}, { puedeRecibirAviso: () => false })(id, runId, p.deps, {});
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'vigilando', aviso: { correo: null, para: PERSONA.correo } });
  });

  it('captura ilegible: CAPTURA_ILEGIBLE, sin llamar al Detective', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    const detective = vi.fn(detectiveQue(CANAL_CANCELACION));
    await p.procesar({ lector: lectorQue({ ...lecturaEjemplo(HOY), legible: false, servicio: null }), detective })(id, runId, p.deps, {});
    expect(await p.memoria.leer(id)).toMatchObject({
      estado: 'error', error: { codigo: 'CAPTURA_ILEGIBLE', agente: 'lector' }, lectura: { legible: false }, datos: null, aviso: null,
    });
    expect(detective).not.toHaveBeenCalled();
    expect((await p.memoria.leerEventos(id)).at(-1)).toMatchObject({ tipo: 'caso.error', codigo: 'CAPTURA_ILEGIBLE' });
  });

  it('sin fecha: FALTA_FECHA_COBRO; al reintentar con la fecha de la persona, queda vigilando', async () => {
    const p = preparar();
    const sinFecha = lectorQue({ ...lecturaEjemplo(HOY), fechaCobro: null, fechaInicio: null, diasPrueba: null });
    const { id, runId } = await p.iniciar();
    await p.procesar({ lector: sinFecha })(id, runId, p.deps, {});
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'error', error: { codigo: 'FALTA_FECHA_COBRO', agente: 'coordinador' }, lectura: { servicio: 'Cine Demo' } });

    const otra = await p.memoria.iniciarCorrida(id, { fechaCobroManual: '2026-12-24' });
    if (otra.resultado !== 'iniciada') throw new Error('no reinició');
    await p.procesar({ lector: sinFecha })(id, otra.runId, p.deps, {});
    const registro = (await p.memoria.leer(id))!;
    expect(registro).toMatchObject({
      estado: 'vigilando', error: null, corridas: 2,
      datos: { fechaCobro: '2026-12-24', fechaCobroOrigen: 'persona' }, aviso: { instante: '2026-12-23T15:00:00.000Z' },
    });
    expect(textos(await p.memoria.leerEventos(id))).toContain('Fecha que indicaste: te cobran el 24 de diciembre. Necesito la página para cancelar Cine Demo.');
  });

  it('fecha pasada o a más de 30 días: COBRO_YA_PASO y COBRO_MUY_LEJOS', async () => {
    for (const [fecha, codigo] of [['2026-12-11', 'COBRO_YA_PASO'], ['2027-01-12', 'COBRO_MUY_LEJOS']] as const) {
      const p = preparar();
      const { id, runId } = await p.iniciar(fecha);
      await p.procesar()(id, runId, p.deps, {});
      expect(await p.memoria.leer(id), fecha).toMatchObject({ estado: 'error', error: { codigo }, aviso: null });
    }
  });

  it('cobro mañana: el aviso es inmediato (instante = cierre, sin programar)', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar('2026-12-13');
    await p.procesar()(id, runId, p.deps, { segundosAviso: 60 });
    const registro = (await p.memoria.leer(id))!;
    expect(registro.aviso).toMatchObject({ adelantado: false, programado: false, segundosAdelanto: null });
    expect(registro.aviso!.instante).toBe(registro.aviso!.instanteReal);
    expect(textos(await p.memoria.leerEventos(id))).toContain('Cobro el 13 de diciembre. Aviso hoy mismo. Se cancela en la página de ayuda.');
  });

  it('el Detective nunca es fatal: si falla, la entrada del directorio; fuera del directorio, no_encontrado', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    await p.procesar({ detective: async () => { throw new Error('sin red'); } })(id, runId, p.deps, {});
    const registro = (await p.memoria.leer(id))!;
    expect(registro).toMatchObject({
      estado: 'vigilando',
      canal: { tipo: 'pagina', origen: 'directorio', verificado: false, pasosVerificados: false, urlCancelacion: URL_CANCELAR_CINE_DEMO, demostracion: true, pasos: [...PASOS_GENERALES] },
    });
    const eventos = await p.memoria.leerEventos(id);
    expect(eventos).toContainEqual(expect.objectContaining({ tipo: 'agente.error', agente: 'detective', seRecupera: true }));
    expect(textos(eventos)).toContain('No pude confirmar la página; usé la de nuestro directorio');

    const q = preparar();
    const otro = await q.iniciar();
    // El Detective devuelve una página para un servicio que no está en el directorio: no se acepta.
    await q.procesar({ lector: lectorQue({ ...lecturaEjemplo(HOY), servicio: 'Otro Servicio' }) })(otro.id, otro.runId, q.deps, {});
    expect(await q.memoria.leer(otro.id)).toMatchObject({
      estado: 'vigilando', datos: { servicio: 'Otro Servicio' },
      canal: { tipo: 'no_encontrado', origen: 'ninguno', urlCancelacion: null, verificado: false, demostracion: false, pasos: [...PASOS_GENERALES] },
    });
    expect(textos(await q.memoria.leerEventos(otro.id))).toContain('No encontré la página para cancelar');
  });

  it('comprobarCanal: lo que no cuadra cae al respaldo', () => {
    const respaldo = canalDeRespaldo('Cine Demo');
    expect(comprobarCanal(CANAL_CANCELACION, 'Cine Demo')).toEqual(CANAL_CANCELACION);
    expect(comprobarCanal({ ...CANAL_CANCELACION, demostracion: false }, 'Cine Demo').demostracion).toBe(true);
    const malos: unknown[] = [
      null, { tipo: 'pagina' },
      { ...CANAL_CANCELACION, descartados: [], urlCancelacion: 'https://otro.example/cancelar' },
      { ...CANAL_CANCELACION, descartados: [], urlCancelacion: URL_CANCELAR_CINE_DEMO.replace('https:', 'http:') },
      { ...CANAL_CANCELACION, descartados: [], urlCancelacion: `https://reclamo-listo-omega.vercel.app.otro.example/cancelar` },
      { ...CANAL_CANCELACION, descartados: [], fuenteUrl: 'https://otro.example/ayuda' },
      { ...CANAL_CANCELACION, descartados: [], verificado: false },
      { ...CANAL_CANCELACION, descartados: [], origen: 'directorio', urlCancelacion: URL_AYUDA_CINE_DEMO },
    ];
    for (const malo of malos) expect(comprobarCanal(malo, 'Cine Demo'), JSON.stringify(malo)).toEqual(respaldo);
    // URL confirmada pero pasos sin confirmar: se queda la página, con los pasos generales.
    expect(comprobarCanal({ ...CANAL_CANCELACION, pasosVerificados: false }, 'Cine Demo'))
      .toMatchObject({ origen: 'pagina', verificado: true, pasosVerificados: false, pasos: [...PASOS_GENERALES] });
    expect(Suscripcion.safeParse({ ...resultadoSuscripcionEjemplo(), canal: canalDeRespaldo('Otro') }).success).toBe(false); // no es un registro completo
  });

  it('el Lector que falla cierra en ERROR_INTERNO; el que no responde, en TIEMPO_AGOTADO a su tope', async () => {
    const p = preparar();
    const uno = await p.iniciar();
    await p.procesar({ lector: async () => { throw new Error('modelo caído'); } })(uno.id, uno.runId, p.deps, {});
    expect(await p.memoria.leer(uno.id)).toMatchObject({ estado: 'error', error: { codigo: 'ERROR_INTERNO', agente: 'lector' } });

    vi.useFakeTimers();
    const q = preparar();
    const dos = await q.iniciar();
    const corrida = q.procesar({ lector: () => new Promise<never>(() => {}) })(dos.id, dos.runId, q.deps, {});
    await vi.advanceTimersByTimeAsync(25_100);
    await corrida;
    expect(await q.memoria.leer(dos.id)).toMatchObject({ estado: 'error', error: { codigo: 'TIEMPO_AGOTADO', agente: 'lector' } });
  });

  it('un Detective que no responde no retiene la corrida, y lo que emita tarde se descarta', async () => {
    vi.useFakeTimers();
    const p = preparar();
    const { id, runId } = await p.iniciar();
    let tardio: (() => Promise<void>) | null = null;
    const detective: DetectiveSuscripcion = (_e, c) => {
      tardio = () => c.emitir({ tipo: 'agente.paso', agente: 'detective', texto: 'Paso tardío', herramienta: 'leer_pagina', enlace: null });
      return new Promise<never>(() => {});
    };
    const corrida = p.procesar({ detective })(id, runId, p.deps, {});
    await vi.advanceTimersByTimeAsync(30_100);
    await corrida;
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'vigilando', canal: { origen: 'directorio' } });
    const antes = (await p.memoria.leerEventos(id)).length;
    await tardio!();
    expect(await p.memoria.leerEventos(id)).toHaveLength(antes);
    expect(textos(await p.memoria.leerEventos(id))).not.toContain('Paso tardío');
  });

  it('nunca más de 100 s: si algo se cuelga, cierra en TIEMPO_AGOTADO antes del tope duro', async () => {
    vi.useFakeTimers();
    let colgar = false;
    const p = preparar({
      repositorio: r => ({ ...r, agregarEvento: (...a) => (colgar ? new Promise<never>(() => {}) : r.agregarEvento(...a)) }),
    });
    const { id, runId } = await p.iniciar();
    colgar = true;
    const desde = Date.now();
    let cerradaEn: number | null = null;
    const corrida = p.procesar()(id, runId, p.deps, {}).then(() => { cerradaEn = Date.now() - desde; });
    await vi.advanceTimersByTimeAsync(97_000);
    expect(cerradaEn).toBeNull();
    await vi.advanceTimersByTimeAsync(1_500);
    await corrida;
    expect(cerradaEn).toBeLessThanOrEqual(100_000);
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'error', error: { codigo: 'TIEMPO_AGOTADO' } });
  });

  it('un cierre que no responde no pasa del tope duro', async () => {
    vi.useFakeTimers();
    const p = preparar({ repositorio: r => ({ ...r, cerrarCorrida: () => new Promise<never>(() => {}) }) });
    const { id, runId } = await p.iniciar();
    let lista = false;
    const corrida = p.procesar()(id, runId, p.deps, {}).then(() => { lista = true; });
    await vi.advanceTimersByTimeAsync(5_100);
    await corrida;
    expect(lista).toBe(true);
    expect(p.lineas.at(-1)).toMatch(/sin cerrar \(vigilando\)$/);
  });

  it('escritura tardía rechazada: una corrida que ya no es la vigente no cambia nada', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    // Corrida con un runId viejo: no emite ni cierra.
    await p.procesar()(id, 'run_viejo', p.deps, {});
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'procesando', runId, datos: null });
    expect(await p.memoria.leerEventos(id)).toEqual([]);

    // La vigente cierra; después, otra con el mismo runId llega tarde y no reescribe nada.
    await p.procesar()(id, runId, p.deps, {});
    const cerrado = (await p.memoria.leer(id))!;
    const eventos = await p.memoria.leerEventos(id);
    await p.procesar({ lector: lectorQue({ ...lecturaEjemplo(HOY), servicio: 'Otro Servicio' }) })(id, runId, p.deps, {});
    expect(await p.memoria.leer(id)).toEqual(cerrado);
    expect(await p.memoria.leerEventos(id)).toEqual(eventos);
    await expect(p.memoria.cerrarCorrida(id, runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'x', agente: null } })).rejects.toThrow();
  });

  it('sin agentes reales todavía, la corrida cierra en ERROR_INTERNO en vez de lanzar', async () => {
    const p = preparar();
    const { id, runId } = await p.iniciar();
    await crearProcesarSuscripcion({ puedeRecibirAviso: () => true, registrar: () => {} })(id, runId, p.deps, {});
    expect(await p.memoria.leer(id)).toMatchObject({ estado: 'error', error: { codigo: 'ERROR_INTERNO' } });
  });
});
