import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Aviso, CanalCancelacion, CodigoError, DatosSuscripcion, DecidirPeticion, DecidirRespuesta, Decision, ERRORES,
  ErrorReclamo, EstadoSuscripcion, EventoCaso, LecturaSuscripcion, NuevaSuscripcion, PARRAFO_SOLICITUD,
  SolicitudCancelacion, Suscripcion, SuscripcionConEventos, TRANSICIONES_SUSCRIPCION, TransicionInvalida,
  cierreSolicitud, httpDeError, puedeTransicionarSuscripcion, textoSolicitud,
} from '@/contracts';
import {
  CANAL_CANCELACION, crearCorreoConsola, crearOrquestadorSuscripcionFalso, crearRepositorioSuscripcionesMemoria,
  datosEjemplo, eventosSuscripcionEjemplo, lecturaEjemplo, suscripcionEjemplo, suscripcionEjemploAdelantada,
  suscripcionEjemploEnviada, suscripcionEjemploError, suscripcionEjemploMantenida, suscripcionEjemploTocaDecidir,
} from '@/fakes';
import { PREFIJO_SUSCRIPCIONES, crearLimitesSuscripciones, obtenerContenedor, reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv, suscripcionesActivas } from '@/lib/env';
import { crearAlmacenMemoria, crearLimitesRedis } from '@/services';

const ejemplo = suscripcionEjemplo();

describe('cada esquema acepta el registro de ejemplo', () => {
  it.each([
    ['LecturaSuscripcion', LecturaSuscripcion, lecturaEjemplo()],
    ['DatosSuscripcion', DatosSuscripcion, datosEjemplo()],
    ['CanalCancelacion', CanalCancelacion, CANAL_CANCELACION],
    ['SolicitudCancelacion', SolicitudCancelacion, ejemplo.solicitud],
    ['Aviso', Aviso, ejemplo.aviso],
    ['Decision (cancelar)', Decision, suscripcionEjemploEnviada().decision],
    ['Decision (mantener)', Decision, suscripcionEjemploMantenida().decision],
    ['Suscripcion (vigilando)', Suscripcion, ejemplo],
    ['Suscripcion (adelantada)', Suscripcion, suscripcionEjemploAdelantada()],
    ['Suscripcion (toca_decidir)', Suscripcion, suscripcionEjemploTocaDecidir()],
    ['Suscripcion (solicitud_enviada)', Suscripcion, suscripcionEjemploEnviada()],
    ['Suscripcion (mantenida)', Suscripcion, suscripcionEjemploMantenida()],
    ['Suscripcion (error, falta la fecha)', Suscripcion, suscripcionEjemploError()],
    ['Suscripcion (error, captura ilegible)', Suscripcion, suscripcionEjemploError('CAPTURA_ILEGIBLE')],
  ] as const)('%s', (_nombre, esquema, valor) => {
    expect(esquema.safeParse(valor).error?.issues).toBeUndefined();
  });

  it('el registro de ejemplo es el caso de demo: cobro el 19 y aviso real el 18 a las 09:00 de México', () => {
    expect(ejemplo.datos).toMatchObject({ servicio: 'Cine Demo', plan: 'Estándar', monto: 149, fechaCobro: '2026-12-19', fechaCobroOrigen: 'captura' });
    expect(ejemplo.aviso).toMatchObject({
      instante: '2026-12-18T15:00:00.000Z', instanteReal: '2026-12-18T15:00:00.000Z',
      adelantado: false, segundosAdelanto: null, programado: true,
      asunto: 'Cine Demo te cobra $149.00 el 19 de diciembre de 2026',
      correo: { estado: 'pendiente', clave: `aviso-sus:${ejemplo.id}` },
    });
    expect(Date.parse(ejemplo.venceEn) - Date.parse(ejemplo.creadoEn)).toBe(45 * 86_400_000);
  });

  it('con el tiempo adelantado, el instante es el cierre + N segundos y la fecha real queda intacta', () => {
    const { aviso } = suscripcionEjemploAdelantada();
    expect(aviso).toMatchObject({
      instante: '2026-12-12T15:01:40.000Z', instanteReal: '2026-12-18T15:00:00.000Z', adelantado: true, segundosAdelanto: 60, programado: true,
    });
  });

  it('demo/suscripcion/registro-esperado.json es una Suscripcion válida e igual al ejemplo', () => {
    const json = JSON.parse(readFileSync('demo/suscripcion/registro-esperado.json', 'utf8'));
    expect(Suscripcion.parse(json)).toEqual(suscripcionEjemplo());
  });

  it('la secuencia de eventos de ejemplo usa EventoCaso sin cambios', () => {
    const eventos = eventosSuscripcionEjemplo().map((e, i) => ({ ...e, seq: i + 1, ts: '2026-12-12T15:00:00.000Z', runId: 'run_1' }));
    for (const e of eventos) expect(EventoCaso.safeParse(e).error?.issues).toBeUndefined();
    expect(eventos).toHaveLength(17);
    expect(eventos[0]).toMatchObject({ tipo: 'caso.estado', estado: 'procesando' });
    expect(eventos.at(-1)?.tipo).toBe('caso.listo');
    // El único `caso.estado` es `procesando`.
    expect(eventos.filter(e => e.tipo === 'caso.estado')).toHaveLength(1);
    expect(eventos.filter(e => e.tipo === 'agente.mensaje').map(e => e.tipo === 'agente.mensaje' && e.texto)).toEqual([
      '12 de diciembre + 7 días: te cobran el 19. Necesito la página para cancelar Cine Demo.',
      'Cobro el 19 de diciembre. Aviso el 18. Se cancela en la página de ayuda.',
    ]);
  });

  it('las peticiones y respuestas de las rutas', () => {
    expect(SuscripcionConEventos.safeParse({ suscripcion: ejemplo, eventos: [], ahora: '2026-12-12T15:00:00.000Z' }).success).toBe(true);
    expect(DecidirPeticion.safeParse({ decision: 'cancelar' }).success).toBe(true);
    expect(DecidirPeticion.safeParse({ decision: 'pausar' }).success).toBe(false);
    expect(DecidirRespuesta.safeParse({
      suscripcion: suscripcionEjemploEnviada(), pasos: [{ paso: 'solicitud', ok: true, texto: 'Solicitud enviada' }],
    }).success).toBe(true);
    expect(NuevaSuscripcion.safeParse({
      persona: ejemplo.persona, captura: { mime: 'image/png', bytes: new Uint8Array([1]) },
    }).success).toBe(true);
    expect(NuevaSuscripcion.safeParse({ persona: ejemplo.persona, captura: { mime: 'application/pdf', bytes: new Uint8Array([1]) } }).success).toBe(false);
  });

  it('la lectura admite de 1 a 31 días de prueba', () => {
    expect(LecturaSuscripcion.safeParse({ ...lecturaEjemplo(), diasPrueba: 31 }).success).toBe(true);
    expect(LecturaSuscripcion.safeParse({ ...lecturaEjemplo(), diasPrueba: 32 }).success).toBe(false);
    expect(LecturaSuscripcion.safeParse({ ...lecturaEjemplo(), diasPrueba: 0 }).success).toBe(false);
  });
});

describe('invariantes de Suscripcion', () => {
  const valida = (s: unknown) => Suscripcion.safeParse(s).success;

  it('vigilando o posterior exige datos, canal, solicitud y aviso', () => {
    for (const estado of ['vigilando', 'toca_decidir'] as const) {
      for (const campo of ['datos', 'canal', 'solicitud', 'aviso'] as const) {
        expect(valida(suscripcionEjemploTocaDecidir({ estado, [campo]: null })), `${estado} sin ${campo}`).toBe(false);
      }
    }
    expect(valida(suscripcionEjemploEnviada({ canal: null }))).toBe(false);
    expect(valida(suscripcionEjemploMantenida({ solicitud: null }))).toBe(false);
    // Antes de terminar la corrida no se exige nada.
    expect(valida(suscripcionEjemplo({ estado: 'procesando', datos: null, canal: null, solicitud: null, aviso: null }))).toBe(true);
  });

  it('solicitud_enviada exige la decisión de cancelar con su correo hecho', () => {
    const enviada = suscripcionEjemploEnviada();
    expect(valida({ ...enviada, decision: null })).toBe(false);
    expect(valida({ ...enviada, decision: suscripcionEjemploMantenida().decision })).toBe(false);
    expect(valida({ ...enviada, decision: { ...enviada.decision!, correo: { ...enviada.decision!.correo!, estado: 'pendiente' } } })).toBe(false);
    expect(valida({ ...enviada, decision: { ...enviada.decision!, correo: null } })).toBe(false);
  });

  it('mantenida exige la decisión de mantener, sin correo', () => {
    const mantenida = suscripcionEjemploMantenida();
    expect(valida({ ...mantenida, decision: null })).toBe(false);
    expect(valida({ ...mantenida, decision: suscripcionEjemploEnviada().decision })).toBe(false);
    expect(valida({ ...mantenida, decision: { ...mantenida.decision!, correo: suscripcionEjemploEnviada().decision!.correo } })).toBe(false);
  });

  it('con una decisión tomada no queda un aviso pendiente', () => {
    const decision = suscripcionEjemploMantenida().decision;
    // El ejemplo en `vigilando` tiene el aviso pendiente.
    expect(valida(suscripcionEjemplo({ decision }))).toBe(false);
    expect(valida(suscripcionEjemplo({ decision, aviso: { ...ejemplo.aviso!, correo: { ...ejemplo.aviso!.correo!, estado: 'cancelado' } } }))).toBe(true);
    expect(valida(suscripcionEjemplo({ decision, aviso: { ...ejemplo.aviso!, correo: null } }))).toBe(true);
  });

  it('un «Cancelar» a medias es válido: decisión congelada y estado todavía sin cerrar', () => {
    const aMedias = suscripcionEjemploTocaDecidir({
      decision: { ...suscripcionEjemploEnviada().decision!, correo: { estado: 'pendiente', clave: `cancelacion:${ejemplo.id}`, idProveedor: null, en: null } },
    });
    expect(Suscripcion.safeParse(aMedias).error?.issues).toBeUndefined();
  });

  it('canal: pagina lleva URL y fuente; no_encontrado no lleva nada', () => {
    expect(valida(suscripcionEjemplo({ canal: { ...CANAL_CANCELACION, urlCancelacion: null } }))).toBe(false);
    expect(valida(suscripcionEjemplo({ canal: { ...CANAL_CANCELACION, fuenteUrl: null } }))).toBe(false);
    const vacio: CanalCancelacion = {
      ...CANAL_CANCELACION, tipo: 'no_encontrado', urlCancelacion: null, fuenteUrl: null, verificado: false, origen: 'ninguno', pasosVerificados: false,
    };
    expect(valida(suscripcionEjemplo({ canal: vacio }))).toBe(true);
    expect(valida(suscripcionEjemplo({ canal: { ...vacio, verificado: true } }))).toBe(false);
    expect(valida(suscripcionEjemplo({ canal: { ...vacio, origen: 'directorio' } }))).toBe(false);
    expect(valida(suscripcionEjemplo({ canal: { ...vacio, urlCancelacion: CANAL_CANCELACION.urlCancelacion } }))).toBe(false);
  });

  it('aviso.adelantado ⇔ segundosAdelanto no nulo', () => {
    expect(valida(suscripcionEjemplo({ aviso: { ...ejemplo.aviso!, adelantado: true } }))).toBe(false);
    expect(valida(suscripcionEjemplo({ aviso: { ...ejemplo.aviso!, segundosAdelanto: 60 } }))).toBe(false);
    expect(valida(suscripcionEjemplo({ aviso: { ...ejemplo.aviso!, adelantado: true, segundosAdelanto: 60 } }))).toBe(true);
  });
});

describe('tabla de transiciones de suscripciones', () => {
  const permitidas: [EstadoSuscripcion, EstadoSuscripcion][] = [
    ['recibido', 'procesando'], ['error', 'procesando'],
    ['procesando', 'vigilando'], ['procesando', 'error'],
    ['procesando', 'preparada'], ['preparada', 'vigilando'],
    ['vigilando', 'toca_decidir'],
    ['vigilando', 'solicitud_enviada'], ['vigilando', 'mantenida'],
    ['toca_decidir', 'solicitud_enviada'], ['toca_decidir', 'mantenida'],
  ];

  it('permite exactamente las de la spec', () => {
    const clave = ([de, a]: [EstadoSuscripcion, EstadoSuscripcion]) => `${de}>${a}`;
    const esperadas = new Set(permitidas.map(clave));
    for (const de of EstadoSuscripcion.options) {
      for (const a of EstadoSuscripcion.options) {
        expect(puedeTransicionarSuscripcion(de, a), `${de} → ${a}`).toBe(esperadas.has(clave([de, a])));
      }
    }
    expect(Object.keys(TRANSICIONES_SUSCRIPCION).sort()).toEqual([...EstadoSuscripcion.options].sort());
    expect(TRANSICIONES_SUSCRIPCION.solicitud_enviada).toEqual([]);
    expect(TRANSICIONES_SUSCRIPCION.mantenida).toEqual([]);
  });
});

describe('textoSolicitud', () => {
  const solicitud = ejemplo.solicitud!;

  it('compone bloqueDatos, parrafoSolicitud y el cierre fijo, en ese orden', () => {
    expect(textoSolicitud(solicitud).split('\n\n')).toEqual([
      'Tengo una suscripción a Cine Demo, plan Estándar. Su cobro automático de $149.00 tiene fecha 19 de diciembre de 2026.',
      'Solicito la cancelación de mi suscripción y que no se realicen nuevos cargos automáticos.',
      'Agradeceré la confirmación por escrito. Pueden responderme a mariana@example.com.',
    ]);
    expect(solicitud.parrafoSolicitud).toBe(PARRAFO_SOLICITUD);
    expect(cierreSolicitud('a@b.mx')).toBe('Agradeceré la confirmación por escrito. Pueden responderme a a@b.mx.');
  });

  it('cabe en 120 palabras, no dice «próximo» ni «antes de» y no afirma con qué correo está registrada la cuenta', () => {
    const texto = textoSolicitud(solicitud);
    expect(texto.split(/\s+/).length).toBeLessThanOrEqual(120);
    expect(texto).not.toMatch(/próximo|antes de|registrad|contraseña|https?:/i);
  });
});

describe('códigos de error nuevos', () => {
  it('los 7 códigos existen con su HTTP y su texto', () => {
    const nuevos = {
      SUSCRIPCION_NO_EXISTE: 404, CAPTURA_ILEGIBLE: null, FALTA_FECHA_COBRO: null, COBRO_YA_PASO: null,
      COBRO_MUY_LEJOS: null, SOLICITUD_NO_VALIDA: 422, DECISION_YA_TOMADA: 409,
    } as const;
    for (const [codigo, http] of Object.entries(nuevos)) {
      expect(CodigoError.options).toContain(codigo);
      expect(ERRORES[codigo as CodigoError].http, codigo).toBe(http);
      expect(ERRORES[codigo as CodigoError].texto.length).toBeGreaterThan(10);
    }
    expect(ERRORES.SUSCRIPCION_NO_EXISTE.texto).toBe('No encontramos esta suscripción.');
    expect(httpDeError('DECISION_YA_TOMADA')).toBe(409);
    expect(CodigoError.options).toHaveLength(47);
  });
});

describe('límites propios, con prefijo sus:', () => {
  function preparar() {
    const ahora = () => new Date('2026-12-12T15:10:00.000Z');
    const almacen = crearAlmacenMemoria(ahora);
    return {
      almacen,
      reclamos: crearLimitesRedis(almacen, { limiteDiario: 150, ahora }),
      suscripciones: crearLimitesSuscripciones(almacen, { limiteDiario: 2, ahora }),
    };
  }

  it('todas sus claves llevan el prefijo', async () => {
    const { almacen, suscripciones } = preparar();
    expect(PREFIJO_SUSCRIPCIONES).toBe('sus:');
    await suscripciones.permitir('201.0.0.1', 'crear');
    await suscripciones.permitir('201.0.0.1', 'procesar');
    await suscripciones.permitir('201.0.0.1', 'aprobar');
    expect(almacen.claves().sort()).toEqual([
      'sus:limite:aprobar:ip:201.0.0.1:2026-12-12T15', 'sus:limite:crear:ip:201.0.0.1:2026-12-12T15',
      'sus:limite:dia:2026-12-12', 'sus:limite:procesar:ip:201.0.0.1:2026-12-12T15',
    ]);
  });

  it('agotar el tope diario de suscripciones no impide crear un reclamo, y al revés', async () => {
    const { almacen, reclamos, suscripciones } = preparar();
    expect(await suscripciones.permitir('201.0.0.1', 'crear')).toBe(true);
    expect(await suscripciones.permitir('201.0.0.2', 'crear')).toBe(true);
    expect(await suscripciones.permitir('201.0.0.3', 'crear')).toBe(false);
    expect(await reclamos.permitir('201.0.0.3', 'crear')).toBe(true);
    expect(await almacen.get('limite:dia:2026-12-12')).toBe('1');

    for (let i = 0; i < 25; i += 1) await reclamos.permitir('201.0.0.9', 'crear');
    expect(await reclamos.permitir('201.0.0.9', 'crear')).toBe(false);
    expect(await suscripciones.permitir('201.0.0.9', 'procesar')).toBe(true);
  });
});

describe('contenedor y bandera SUSCRIPCIONES', () => {
  const NOMBRES = ['SUSCRIPCIONES', 'SUBS_DAILY_LIMIT', 'ALLOWED_RECIPIENTS', 'FOLLOWUP_SECONDS'] as const;
  const original = Object.fromEntries(NOMBRES.map(n => [n, process.env[n]]));

  function entorno(valores: Partial<Record<(typeof NOMBRES)[number], string>>) {
    for (const n of NOMBRES) delete process.env[n];
    Object.assign(process.env, valores);
    reiniciarEnv();
    reiniciarContenedor();
  }

  afterEach(() => {
    for (const n of NOMBRES) {
      if (original[n] === undefined) delete process.env[n];
      else process.env[n] = original[n];
    }
    reiniciarEnv();
    reiniciarContenedor();
  });

  it('con la bandera apagada, contenedor.suscripciones es undefined', () => {
    entorno({});
    expect(suscripcionesActivas()).toBe(false);
    const contenedor = obtenerContenedor();
    expect(contenedor.suscripciones).toBeUndefined();
    expect('suscripciones' in contenedor).toBe(false);
    expect(contenedor.procesarCaso).toBeTypeOf('function');
  });

  it('con USE_FAKES=1 SUSCRIPCIONES=1 entrega el orquestador falso y el repositorio en memoria, y recorre el flujo', async () => {
    entorno({ SUSCRIPCIONES: '1', ALLOWED_RECIPIENTS: 'mariana@example.com', SUBS_DAILY_LIMIT: '2' });
    expect(suscripcionesActivas()).toBe(true);
    const contenedor = obtenerContenedor();
    const modulo = contenedor.suscripciones!;
    expect(modulo).toBeDefined();
    const { servicios } = modulo;
    // El mismo correo de reclamos: única salida de correo. Los límites son otra instancia.
    expect(servicios.correo).toBe(contenedor.servicios.correo);
    expect(servicios.limites).not.toBe(contenedor.servicios.limites);

    const creada = await servicios.suscripciones.crear({
      persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
      captura: { mime: 'image/png', bytes: readFileSync('demo/suscripcion/bienvenida-cine-demo.png') },
    });
    expect(creada).toMatchObject({ estado: 'recibido', corridas: 0 });
    expect((await servicios.suscripciones.leerCaptura(creada.id))?.mime).toBe('image/png');

    const inicio = await servicios.suscripciones.iniciarCorrida(creada.id);
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    expect(await servicios.suscripciones.iniciarCorrida(creada.id)).toEqual({ resultado: 'en_curso', runId: inicio.runId });
    await modulo.procesar(creada.id, inicio.runId, servicios, {});

    // Estado y aviso quedan guardados en el mismo cierre.
    const lista = (await servicios.suscripciones.leer(creada.id))!;
    expect(lista.estado).toBe('vigilando');
    expect(lista.datos?.servicio).toBe('Cine Demo');
    expect(lista.aviso?.correo).toMatchObject({ estado: 'pendiente', clave: `aviso-sus:${creada.id}` });
    expect(await servicios.suscripciones.iniciarCorrida(creada.id)).toEqual({ resultado: 'ya_lista' });
    const eventos = await servicios.suscripciones.leerEventos(creada.id);
    expect(eventos).toHaveLength(17);
    expect(eventos.at(-1)?.tipo).toBe('caso.listo');

    // El aviso se programa una sola vez, con el instante único.
    await modulo.asegurarAviso(creada.id, servicios);
    await modulo.asegurarAviso(creada.id, servicios);
    const correo = crearCorreoConsolaDe(contenedor.servicios.correo);
    expect(correo.enviados).toHaveLength(1);
    expect(correo.enviados[0]).toMatchObject({ para: 'mariana@example.com', claveIdempotencia: `aviso-sus:${creada.id}` });
    expect(correo.enviados[0]?.programarPara?.toISOString()).toBe(lista.aviso?.instante);
    expect(await servicios.suscripciones.listarAvisosProgramados()).toEqual([creada.id]);

    // «Cancelar»: retira el aviso programado y envía UNA solicitud; «Mantener» ya no se acepta.
    const { suscripcion, pasos } = await modulo.decidir(creada.id, 'cancelar', servicios);
    expect(suscripcion.estado).toBe('solicitud_enviada');
    expect(suscripcion.aviso?.correo?.estado).toBe('cancelado');
    expect(pasos.map(p => [p.paso, p.ok])).toEqual([['aviso', true], ['solicitud', true]]);
    await modulo.decidir(creada.id, 'cancelar', servicios);
    expect(correo.enviados).toHaveLength(2);
    expect(correo.enviados[0]?.cancelado).toBe(true);
    expect(correo.enviados[1]).toMatchObject({ cc: 'mariana@example.com', responderA: 'mariana@example.com', claveIdempotencia: `cancelacion:${creada.id}` });
    expect(correo.enviados[1]?.texto).toContain(textoSolicitud(suscripcion.solicitud!));
    await expect(modulo.decidir(creada.id, 'mantener', servicios)).rejects.toMatchObject({ codigo: 'DECISION_YA_TOMADA' });
    expect(await modulo.retirarAvisos(servicios)).toEqual({ cancelados: 0, fallidos: [] });

    // Tope diario propio (SUBS_DAILY_LIMIT=2); los límites de reclamos no se enteran.
    expect(await servicios.limites.permitir('201.0.0.1', 'crear')).toBe(true);
    expect(await servicios.limites.permitir('201.0.0.2', 'crear')).toBe(true);
    expect(await servicios.limites.permitir('201.0.0.3', 'crear')).toBe(false);
    expect(await contenedor.servicios.limites.permitir('201.0.0.3', 'crear')).toBe(true);
  });
});

/** En modo falso el correo del contenedor es el de consola, que guarda lo que «salió». */
function crearCorreoConsolaDe(correo: unknown): ReturnType<typeof crearCorreoConsola> {
  return correo as ReturnType<typeof crearCorreoConsola>;
}

describe('repositorio en memoria y orquestador falso', () => {
  function preparar(inicio = '2026-12-12T15:00:00.000Z') {
    let ms = Date.parse(inicio);
    const ahora = () => new Date(ms);
    const suscripciones = crearRepositorioSuscripcionesMemoria({ ahora });
    const correo = crearCorreoConsola({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: ['mariana@example.com'], silencioso: true });
    return {
      deps: { suscripciones, correo, limites: { permitir: async () => true }, ahora },
      avanzar: (segundos: number) => { ms += segundos * 1000; },
      crear: () => suscripciones.crear({
        persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
        captura: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) },
      }),
    };
  }
  const procesar = crearOrquestadorSuscripcionFalso({ pausaMs: () => 0 });

  it('la transición vigilando → toca_decidir la gobierna aviso.instante, no el correo', async () => {
    const { deps, avanzar, crear } = preparar();
    const { id } = await crear();
    const inicio = await deps.suscripciones.iniciarCorrida(id);
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    await procesar(id, inicio.runId, deps, { segundosAviso: 60 });

    const lista = (await deps.suscripciones.leer(id))!;
    expect(lista).toMatchObject({ estado: 'vigilando', aviso: { adelantado: true, segundosAdelanto: 60, instanteReal: '2026-12-18T15:00:00.000Z' } });
    expect(Date.parse(lista.aviso!.instante) - deps.ahora().getTime()).toBe(60_000);
    avanzar(59);
    expect((await deps.suscripciones.leer(id))?.estado).toBe('vigilando');
    avanzar(1);
    const toca = (await deps.suscripciones.leer(id))!;
    expect(toca.estado).toBe('toca_decidir');
    expect(toca.aviso?.correo?.estado).toBe('pendiente'); // el correo todavía no salió, y no importa
  });

  it('el vencimiento es absoluto: a los 45 días el registro ya no existe, y ninguna escritura lo mueve', async () => {
    const { deps, avanzar, crear } = preparar();
    const creada = await crear();
    avanzar(44 * 86_400);
    const guardada = await deps.suscripciones.guardar(creada.id, { venceEn: '2030-01-01T00:00:00.000Z' });
    expect(guardada.venceEn).toBe(creada.venceEn);
    avanzar(86_400);
    expect(await deps.suscripciones.leer(creada.id)).toBeNull();
    await expect(deps.suscripciones.iniciarCorrida(creada.id)).rejects.toBeInstanceOf(ErrorReclamo);
  });

  it('una fecha manual fuera de rango cierra en error, y con una válida manda la fecha de la persona', async () => {
    const { deps, crear } = preparar();
    const { id } = await crear();
    let inicio = await deps.suscripciones.iniciarCorrida(id, { fechaCobroManual: '2026-12-11' });
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    await procesar(id, inicio.runId, deps, {});
    expect(await deps.suscripciones.leer(id)).toMatchObject({ estado: 'error', error: { codigo: 'COBRO_YA_PASO' }, fechaCobroManual: '2026-12-11' });
    expect((await deps.suscripciones.leerEventos(id)).at(-1)).toMatchObject({ tipo: 'caso.error', codigo: 'COBRO_YA_PASO' });

    inicio = await deps.suscripciones.iniciarCorrida(id, { fechaCobroManual: '2027-01-12' });
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    await procesar(id, inicio.runId, deps, {});
    expect((await deps.suscripciones.leer(id))?.error?.codigo).toBe('COBRO_MUY_LEJOS');

    // Cobro mañana: decisión inmediata, el instante es el cierre.
    inicio = await deps.suscripciones.iniciarCorrida(id, { fechaCobroManual: '2026-12-13' });
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    await procesar(id, inicio.runId, deps, { segundosAviso: 60 });
    const lista = (await deps.suscripciones.leer(id))!;
    expect(lista).toMatchObject({
      estado: 'toca_decidir', corridas: 3, error: null,
      datos: { fechaCobro: '2026-12-13', fechaCobroOrigen: 'persona' },
      aviso: { adelantado: false, programado: false, instante: '2026-12-12T15:00:00.000Z' },
    });
  });

  it('con 3 corridas en error no hay más reintentos', async () => {
    const { deps, crear } = preparar();
    const { id } = await crear();
    for (let i = 0; i < 3; i += 1) {
      const inicio = await deps.suscripciones.iniciarCorrida(id, { fechaCobroManual: '2026-12-01' });
      if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
      await procesar(id, inicio.runId, deps, {});
    }
    expect(await deps.suscripciones.iniciarCorrida(id)).toEqual({ resultado: 'sin_reintentos' });
  });

  it('guardar respeta la tabla de transiciones y no saca un registro de procesando', async () => {
    const { deps, crear } = preparar();
    const { id } = await crear();
    await expect(deps.suscripciones.guardar(id, { estado: 'mantenida' })).rejects.toBeInstanceOf(TransicionInvalida);
    await deps.suscripciones.iniciarCorrida(id);
    await expect(deps.suscripciones.guardar(id, { estado: 'error' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(deps.suscripciones.leer('no-existe')).resolves.toBeNull();
    await expect(deps.suscripciones.iniciarCorrida('no-existe')).rejects.toMatchObject({ codigo: 'SUSCRIPCION_NO_EXISTE' });
  });

  it('«Mantener» cierra el registro sin enviar nada y retira el aviso pendiente', async () => {
    const { deps, crear } = preparar();
    const { id } = await crear();
    const inicio = await deps.suscripciones.iniciarCorrida(id);
    if (inicio.resultado !== 'iniciada') throw new Error('la corrida no inició');
    await procesar(id, inicio.runId, deps, {});
    const { crearMensajeroSuscripciones } = await import('@/services/suscripciones');
    const mensajero = crearMensajeroSuscripciones({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [], urlBase: 'http://localhost:3000' });
    const { suscripcion } = await mensajero.decidir(id, 'mantener', deps);
    expect(suscripcion).toMatchObject({ estado: 'mantenida', decision: { opcion: 'mantener', correo: null }, aviso: { correo: { estado: 'cancelado' } } });
    expect(deps.correo.enviados).toHaveLength(0);
    // Con decisión tomada, asegurarAviso ya no envía nada.
    await mensajero.asegurarAviso(id, deps);
    expect(deps.correo.enviados).toHaveLength(0);
    await expect(mensajero.decidir(id, 'cancelar', deps)).rejects.toMatchObject({ codigo: 'DECISION_YA_TOMADA' });
  });
});
