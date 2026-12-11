import { describe, expect, it, vi } from 'vitest';
import { Caso, ErrorReclamo, textoCarta, type Movimiento } from '@/contracts';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { sumarDias } from '@/lib/fechas';
import { obtenerModuloTipo, moduloDisponible, type ContextoTipo, type CambiosCorrida } from '@/services/tipos';
import { moduloCobro } from '@/services/tipos/cobro';
import {
  aCentavos, montosDelRelato, reconoceDelRelato, recortarAnomalias, sanear, senalDelRelato, type LecturaMovimientos,
} from '@/services/tipos/cobro/borde';
import { estadoCuentaDemo } from '@/services/tipos/cobro/demo';

const HOY = '2026-12-11';
const DUPLICADO = 'Me cobraron dos veces en Tienda Centro, quiero que me devuelvan uno.';

function casoCobro(cambios: Partial<Caso> = {}): Caso {
  return casoEjemplo({
    id: 'caso_cobro_000000000001', tipo: 'cobro', estado: 'procesando', relatoEscrito: DUPLICADO, relato: null, boleta: null,
    hechos: null, derecho: null, normas: [], canal: null, carta: null, revision: null, escalamiento: null, cobro: null, ...cambios,
  });
}

type Corrida = { cambios: CambiosCorrida; parcial: CambiosCorrida; error: unknown; lector: ReturnType<typeof vi.fn> };

async function correr(caso: Caso, lectura: LecturaMovimientos = estadoCuentaDemo(HOY)): Promise<Corrida> {
  const parcial: CambiosCorrida = {};
  const lector = vi.fn(async () => structuredClone(lectura));
  const agentes = {
    lectorMovimientos: lector,
    detective: async () => { throw new Error('sin red'); },
  } as unknown as ContextoTipo['agentes'];
  const contexto: ContextoTipo = {
    hoy: HOY, signal: new AbortController().signal, emitir: async () => {}, agentes, modulo: moduloCobro,
    insumos: { imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null, plazosGuardados: null, transcripcionRecuperada: () => null },
    descartarAudio: async () => {}, seguir: () => {}, restante: () => 90_000,
    guardarParcial: c => { Object.assign(parcial, structuredClone(c)); },
    llamar: (_e, _t, f) => f(agentes),
  };
  try {
    const r = await moduloCobro.procesar(structuredClone(caso), contexto);
    return { cambios: r.cambios, parcial, error: null, lector };
  } catch (error) {
    return { cambios: {}, parcial, error, lector };
  }
}

const codigo = (e: unknown) => (e instanceof ErrorReclamo ? e.codigo : String(e));
const fila = (n: number, fecha: string, comercio: string, monto: number): Movimiento =>
  ({ n, fecha, comercio, comercioNormalizado: comercio.toUpperCase(), monto, moneda: 'MXN' });

describe('módulo de cobro: registro y borde', () => {
  it('queda registrado con una línea y disponible', () => {
    expect(obtenerModuloTipo('cobro')).toBe(obtenerModuloTipo('cobro'));
    expect(obtenerModuloTipo('cobro').procesar).toBe(moduloCobro.procesar);
    expect(moduloDisponible('cobro')).toBe(true);
  });
  it('EV-91 y EV-92: declara que no conserva ni adjunta la captura', () => {
    expect(moduloCobro.conservaImagen).toBe(false);
    expect(moduloCobro.adjuntaImagen).toBe(false);
  });
  it('convierte pesos a centavos con redondeo, sin error binario', () => {
    expect([1299, 642.5, 215.9, 0.29, 0.1 + 0.2, 1.005, 0.07].map(aCentavos)).toEqual([129900, 64250, 21590, 29, 30, 101, 7]);
  });
  it('sanea números de 8 dígitos o más con cualquier separador (§5)', () => {
    for (const t of ['TIENDA 4111 1111 1111 1111', 'PAGO 4111/1111/1111/1111', 'CTA ４１１１２２２２']) {
      expect(sanear(t)).not.toMatch(/\p{Nd}/u);
    }
    expect(sanear('Gasolinera Ruta 5')).toBe('Gasolinera Ruta 5');
  });
  it('lee del relato si reconoce al comercio, con «no estoy seguro» primero', () => {
    expect(reconoceDelRelato(DUPLICADO)).toBe('si');
    expect(reconoceDelRelato('Yo no compré eso y no sé qué es')).toBe('no');
    expect(reconoceDelRelato('No estoy segura si lo compré yo')).toBe('no_seguro');
    expect(reconoceDelRelato('Revisen este cargo, por favor')).toBeNull();
  });
  it('saca montos escritos y un solo comercio nombrado', () => {
    expect(montosDelRelato('me cobraron $1,299.00 y 149 pesos el 2 de diciembre')).toEqual([129900, 14900]);
    const filas = estadoCuentaDemo(HOY).movimientos.map(m => ({ ...m, montoCentavos: aCentavos(m.monto) }));
    expect(senalDelRelato(DUPLICADO, filas)).toEqual({ comercio: 'Tienda Centro' });
    expect(senalDelRelato('Tienda Centro y Farmacia Sur me cobraron', filas)).toBeUndefined();
  });
  it('recorta a cinco anomalías: primero la señalada y los duplicados de confianza alta', () => {
    const a = (tipo: 'duplicado' | 'recurrente' | 'senalado', confianza: 'alta' | 'media', n: number) =>
      ({ tipo, confianza, movimientos: [n], texto: `t${n}` });
    const r = recortarAnomalias([a('recurrente', 'media', 1), a('duplicado', 'media', 2), a('recurrente', 'media', 3),
      a('duplicado', 'alta', 4), a('recurrente', 'media', 5), a('senalado', 'alta', 6), a('duplicado', 'alta', 7)]);
    expect(r.map(x => x.movimientos[0])).toEqual([6, 4, 7, 2, 1]);
  });
});

describe('módulo de cobro: corrida', () => {
  it('EV-84 y EV-87: el duplicado del mismo día, vía comercio, reclama solo una copia', async () => {
    const { cambios, error } = await correr(casoCobro({ respuestas: { senalados: [4] } }));
    expect(error).toBeNull();
    const cobro = cambios.cobro!;
    expect(cobro.anomalias.find(a => a.tipo === 'duplicado')).toMatchObject({ movimientos: [3, 4], confianza: 'alta' });
    expect(cobro.via).toBe('comercio');
    expect(cobro.viaOrigen).toBe('relato');
    expect(cobro.senalados).toEqual([4]);
    expect(cobro.montoReclamado).toBe(1299);
    expect(cambios.carta!.asunto).toBe('Solicitud de devolución de un cobro duplicado');
    expect(cambios.carta!.normasCitadas).toEqual(['mx-art7']);
    expect(cambios.escalamiento!.organismo).toBe('PROFECO');
    const final = Caso.parse({ ...casoCobro(), ...cambios, estado: 'listo_para_aprobar' });
    expect(moduloCobro.validarCarta(final, HOY)).toEqual([]);
    expect(cambios.normas!.every(n => n.fuenteUrl.startsWith('https://'))).toBe(true);
  });
  it('EV-85: dos cobros iguales a 30 días son recurrentes, no duplicados, y se pide elegir', async () => {
    const lectura = { legible: true, fechaCorte: null, movimientos: [fila(1, '2026-10-05', 'Stream Uno', 199), fila(2, '2026-11-04', 'Stream Uno', 199)] };
    const { parcial, error } = await correr(casoCobro({ relatoEscrito: 'Revisen estos cargos de mi estado de cuenta.' }), lectura);
    expect(codigo(error)).toBe('COBRO_NO_ENCONTRADO');
    expect(parcial.cobro!.anomalias.map(a => a.tipo)).toEqual(['recurrente']);
    expect(parcial.cobro!.anomalias.some(a => a.tipo === 'senalado')).toBe(false);
  });
  it('EV-86: mismo monto en comercios distintos no es anomalía', async () => {
    const lectura = { legible: true, fechaCorte: null, movimientos: [fila(1, '2026-12-02', 'Tienda Centro', 1299), fila(2, '2026-12-02', 'Farmacia Sur', 1299)] };
    const { parcial, error } = await correr(casoCobro({ relatoEscrito: 'Revisen estos cargos de mi estado de cuenta.' }), lectura);
    expect(codigo(error)).toBe('COBRO_NO_ENCONTRADO');
    expect(parcial.cobro!.anomalias).toEqual([]);
  });
  it('sin señal clara no se reclama nada: se guardan las filas y se pregunta cuál', async () => {
    const caso = casoCobro({ relatoEscrito: 'Hay algo raro en mi estado de cuenta de este mes.' });
    const primera = await correr(caso);
    expect(codigo(primera.error)).toBe('COBRO_NO_ENCONTRADO');
    const guardado = Caso.parse({ ...caso, ...primera.parcial, estado: 'error', error: { codigo: 'COBRO_NO_ENCONTRADO', mensaje: '¿Cuál?', agente: null } });
    expect(moduloCobro.datosFaltantes(guardado).map(d => d.campo)).toEqual(['senalados', 'reconoceComercio']);
    // La persona elige la fila 4 y dice que sí compró: segunda corrida, sin volver a leer la imagen.
    const elegido = { ...guardado, estado: 'procesando' as const, respuestas: { senalados: [4], reconoceComercio: 'si' as const } };
    expect(moduloCobro.datosFaltantes(elegido)).toEqual([]);
    const segunda = await correr(elegido);
    expect(segunda.error).toBeNull();
    expect(segunda.lector).not.toHaveBeenCalled();
    expect(segunda.cambios.cobro).toMatchObject({ senalados: [4], montoReclamado: 1299, via: 'comercio', viaOrigen: 'persona' });
  });
  it('si no se sabe si reconoce al comercio, pregunta con su nombre', async () => {
    const caso = casoCobro({ relatoEscrito: 'Revisen el cargo de Tienda Centro, por favor.', respuestas: { senalados: [4] } });
    const r = await correr(caso);
    expect(codigo(r.error)).toBe('FALTA_RECONOCE_COMERCIO');
    const guardado = Caso.parse({ ...caso, ...r.parcial, estado: 'error', error: { codigo: 'FALTA_RECONOCE_COMERCIO', mensaje: '¿?', agente: null } });
    expect(moduloCobro.datosFaltantes(guardado)).toEqual([{ campo: 'reconoceComercio', pregunta: '¿Le compraste algo a Tienda Centro?' }]);
  });
  it('EV-88 y EV-126: «yo no compré eso» va al banco, cita solo el art. 23 y estima desde la operación', async () => {
    const sinCorte = { ...estadoCuentaDemo(HOY), fechaCorte: null };
    const { cambios, error } = await correr(casoCobro({ relatoEscrito: 'Yo no compré eso, no reconozco ese cargo.', respuestas: { senalados: [5] } }), sinCorte);
    expect(error).toBeNull();
    const fecha = sinCorte.movimientos[4]!.fecha;
    expect(cambios.cobro).toMatchObject({ via: 'banco', viaOrigen: 'relato', limite: sumarDias(fecha, 90), montoReclamado: 149 });
    expect(cambios.carta!.normasCitadas.every(id => id.startsWith('mx-ltosf23'))).toBe(true);
    expect(cambios.derecho!.advertencias.join(' ')).toMatch(/estimación/i);
    expect(cambios.escalamiento).toMatchObject({ organismo: 'CONDUSEF', via: 'condusef_portal' });
    // Condición de fusión: en la vía banco ningún dato persistido ni salida común menciona Profeco.
    const caso = Caso.parse({ ...casoCobro(), ...cambios, estado: 'listo_para_aprobar' });
    const salidas = [caso, moduloCobro.documento(caso, caso.carta!), moduloCobro.resumen(caso, 'https://ejemplo.test'),
      moduloCobro.avisos(caso, { ahora: new Date(), enviadoEn: new Date().toISOString(), urlBase: 'https://ejemplo.test' }).correo];
    expect(JSON.stringify(salidas)).not.toMatch(/profeco/i);
    expect(moduloCobro.validarCarta(caso, HOY)).toEqual([]);
  });
  it('EV-125: con fecha de corte, el plazo se cuenta desde el corte', async () => {
    const lectura = estadoCuentaDemo(HOY);
    const { cambios } = await correr(casoCobro({ relatoEscrito: 'Yo no compré eso, no reconozco ese cargo.', respuestas: { senalados: [5] } }), lectura);
    expect(cambios.cobro!.fechaCorte).toBe(lectura.fechaCorte);
    expect(cambios.cobro!.limite).toBe(sumarDias(lectura.fechaCorte!, 90));
    expect(cambios.derecho!.advertencias.join(' ')).not.toMatch(/estimación/i);
  });
  it('EV-89: «no estoy seguro» toma la vía del banco por defecto y lo explica', async () => {
    const { cambios } = await correr(casoCobro({ respuestas: { senalados: [4], reconoceComercio: 'no_seguro' } }));
    expect(cambios.cobro).toMatchObject({ via: 'banco', viaOrigen: 'por_defecto' });
    expect(cambios.derecho!.explicacionSimple).toMatch(/no estás seguro/);
  });
  it('EV-90: ningún dato guardado ni la carta llevan 8 dígitos seguidos o un número de tarjeta', async () => {
    const lectura = estadoCuentaDemo(HOY);
    lectura.movimientos[2] = { ...lectura.movimientos[2]!, comercio: 'Tienda Centro 4111 1111 1111 1111' };
    lectura.movimientos[3] = { ...lectura.movimientos[3]!, comercio: 'Tienda Centro 4111-1111-1111-1111' };
    const { cambios, error } = await correr(casoCobro({ respuestas: { senalados: [4] } }), lectura);
    expect(error).toBeNull();
    const todo = JSON.stringify(cambios);
    expect(todo).not.toMatch(/\d{8,}/);
    expect(todo).not.toMatch(/4111/);
    expect(textoCarta(cambios.carta!)).not.toMatch(/(?:\d[ -]?){8,}/);
  });
  it('EV-93: el validador rechaza «fraude», «robo», «estafa», montos ajenos y 8 dígitos', async () => {
    const { cambios } = await correr(casoCobro({ respuestas: { senalados: [4] } }));
    const base = Caso.parse({ ...casoCobro(), ...cambios, estado: 'listo_para_aprobar' });
    for (const texto of ['Esto es un fraude.', 'Fue un robo.', 'Es una estafa.', 'Me cobraron $9,999.00.', 'Mi cuenta 12345678.', 'Deja de pagar.']) {
      const carta = { ...base.carta!, parrafoFalla: texto };
      expect(moduloCobro.validarCarta({ ...base, carta }, HOY).length, texto).toBeGreaterThan(0);
    }
  });
  it('R13: Chile queda apagado con «camino no disponible»', async () => {
    const { error } = await correr(casoCobro({ pais: 'CL' }));
    expect(codigo(error)).toBe('CAMINO_NO_DISPONIBLE');
  });
  it('captura sin cargos: CAPTURA_SIN_MOVIMIENTOS', async () => {
    const { error } = await correr(casoCobro(), { legible: true, fechaCorte: null, movimientos: [fila(1, '2026-12-01', 'Abono', -50)] });
    expect(codigo(error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
  });
});

describe('módulo de cobro: documento, avisos y resumen', () => {
  it('el documento lista las filas en texto, sin la captura', async () => {
    const { cambios } = await correr(casoCobro({ respuestas: { senalados: [4] } }));
    const caso = Caso.parse({ ...casoCobro(), ...cambios, estado: 'listo_para_aprobar' });
    const doc = moduloCobro.documento(caso, caso.carta!);
    expect(doc.filas.map(f => f[0])).toEqual(['Cargo 1', 'Cargo 2', 'Monto reclamado', 'Fecha de corte']);
    expect(doc.parrafos.join(' ')).toContain('$1,299.00 MXN');
  });
  it('recordatorio: vía banco a 45 días; vía comercio a 5 días hábiles', async () => {
    const ahora = new Date('2026-12-11T15:00:00Z');
    const comercio = Caso.parse({ ...casoCobro(), ...(await correr(casoCobro({ respuestas: { senalados: [4] } }))).cambios, estado: 'listo_para_aprobar' });
    const plan = moduloCobro.avisos(comercio, { ahora, enviadoEn: ahora.toISOString(), urlBase: 'https://ejemplo.test' });
    expect(plan.programadoPara.getTime() - ahora.getTime()).toBeLessThan(10 * 86_400_000);
    expect(plan.correo?.texto).toContain('Profeco');
    const banco = { ...comercio, cobro: { ...comercio.cobro!, via: 'banco' as const } };
    const planBanco = moduloCobro.avisos(banco, { ahora, enviadoEn: ahora.toISOString(), urlBase: 'https://ejemplo.test' });
    expect(planBanco.programadoPara.getTime() - ahora.getTime()).toBe(45 * 86_400_000);
    expect(planBanco.correo?.texto).toContain('Condusef');
    expect(planBanco.correo?.texto).not.toMatch(/profeco/i);
  });
});

describe('EV-95: con COBROS apagada el camino no se ofrece', () => {
  it('el estado de cuenta se clasifica como «otro» y, con la bandera encendida, como estado_cuenta', async () => {
    const imagen = { mime: 'image/png' as const, bytes: new Uint8Array([137, 80, 78, 71]) };
    const apagado = await crearClasificadorFalso({ cobros: false })({ imagen, nombreArchivo: 'estado-cuenta-banco-demo.png', zonaHoraria: 'America/Mexico_City' });
    expect(apagado.tipo).toBe('otro');
    const encendido = await crearClasificadorFalso({ cobros: true })({ imagen, nombreArchivo: 'estado-cuenta-banco-demo.png', zonaHoraria: 'America/Mexico_City' });
    expect(encendido).toMatchObject({ tipo: 'estado_cuenta', pais: 'MX' });
  });
});
