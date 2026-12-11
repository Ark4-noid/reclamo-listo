// Sondas de la revisión cruzada del PR #80, convertidas en pruebas. Cada bloque nombra su hallazgo.
import { describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/casos/[id]/route';
import { Caso, textoCarta, type LecturaMovimientos } from '@/contracts';
import { crearContenedorFalso } from '@/fakes';
import { crearEscucha } from '@/agents/escucha';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { resumenDeCaso } from '@/services/resumen';
import type { CambiosCorrida, ContextoTipo } from '@/services/tipos';
import { moduloCobro } from '@/services/tipos/cobro';
import { cifrasLargas, niegaReclamo, taparDatos } from '@/services/tipos/cobro/borde';
import { estadoCuentaDemo } from '@/services/tipos/cobro/demo';
import { FECHA_PRESENTACION } from '@/services/tipos/cobro/escalamiento';
import { modeloQue, textoDe } from '../../agentes/simulados';

const HOY = '2026-12-11';
// Datos sintéticos de prueba: una tarjeta de prueba, un titular y un saldo inventados.
const TARJETA = '4111111111111111';
const TITULAR = 'Mariana Secreta';
const SALDO = '7654.32';
const TRANSCRIPCION = `Mi tarjeta ${TARJETA}, titular ${TITULAR}, saldo ${SALDO}; no hice esa compra de Cine Demo.`;
const SENSIBLE = [TARJETA, '4111', TITULAR, 'Secreta', SALDO, '7,654.32'];

const base = (extra: Partial<Caso> = {}) => casoEjemplo({
  tipo: 'cobro', estado: 'procesando', relatoEscrito: 'Hay algo raro.', relato: null, boleta: null, hechos: null, derecho: null,
  normas: [], canal: null, carta: null, revision: null, escalamiento: null, cobro: null, ...extra,
});

async function correr(caso: Caso, lectura: LecturaMovimientos = estadoCuentaDemo(HOY), audio = false) {
  const parcial: CambiosCorrida = {};
  const eventos: unknown[] = [];
  const agentes = {
    lectorMovimientos: async () => lectura,
    detective: async () => { throw new Error('sin red'); },
    escucha: async () => ({ ...casoEjemplo().relato!, transcripcion: TRANSCRIPCION }),
  } as unknown as ContextoTipo['agentes'];
  const contexto: ContextoTipo = {
    hoy: HOY, signal: new AbortController().signal, emitir: async e => { eventos.push(e); }, agentes, modulo: moduloCobro,
    insumos: {
      imagen: { mime: 'image/png', bytes: new Uint8Array([1]) },
      audio: audio ? { mime: 'audio/webm', bytes: new Uint8Array([1]) } : null,
      plazosGuardados: null, transcripcionRecuperada: () => null,
    },
    descartarAudio: async () => {}, seguir: () => {}, restante: () => 90_000,
    guardarParcial: c => { Object.assign(parcial, c); }, llamar: (_a, _t, f) => f(agentes),
  };
  try {
    return { resultado: await moduloCobro.procesar(caso, contexto), parcial, eventos, error: null };
  } catch (e) {
    return { resultado: null, parcial, eventos, error: e as Error & { codigo?: string } };
  }
}

describe('revisión #80 · 1 (bloqueante): lo dicho en el audio no se guarda con datos sensibles', () => {
  it('taparDatos quita tarjeta (junta o en grupos), titular y saldo, y respeta fechas y montos', () => {
    const t = taparDatos(`${TRANSCRIPCION} Otra: 4111 1111 1111 1111 y 4111/1111/1111/1111. Fue el 02/12/2026 por $1,299.00.`);
    for (const s of SENSIBLE) expect(t).not.toContain(s);
    expect(t).toContain('02/12/2026');
    expect(t).toContain('$1,299.00');
    expect(t).toContain('no hice esa compra de Cine Demo');
  });

  it.each([
    '4111 / 1111 / 1111 / 1111',
    '4111 - 1111 - 1111 - 1111',
    '4111 guion 1111 guion 1111 guion 1111',
    '4111 espacio 1111 espacio 1111 espacio 1111',
    '٤١١١ ١١١١ ١١١١ ١١١١',
    '4111\u00a0/\u00a01111 · 1111 — 1111',
  ])('recotejo · 1: «%s» se enmascara dejando los últimos cuatro, en el saneador y en el validador', tarjeta => {
    const t = taparDatos(`Mi tarjeta ${tarjeta}; revisen estos cargos.`);
    expect(t).toContain('••••1111');
    expect(t.replace(/\D/g, '')).not.toMatch(/\d{8,}/);
    expect(cifrasLargas(`Cuenta ${tarjeta}.`)).toHaveLength(1);
  });

  it('el audio resuelve la vía en la misma corrida (10) y lo estructurado se guarda saneado', async () => {
    const r = await correr(base({ relatoEscrito: null, tieneAudio: true, respuestas: { senalados: [5] } }), estadoCuentaDemo(HOY), true);
    expect(r.error).toBeNull();
    expect(r.resultado?.cambios.cobro).toMatchObject({ via: 'banco', viaOrigen: 'relato', senalados: [5] });
    const todo = JSON.stringify({ parcial: r.parcial, eventos: r.eventos, cambios: r.resultado?.cambios });
    for (const s of SENSIBLE) expect(todo).not.toContain(s);
  });

  it.each(['escrito', 'audio'] as const)('de punta a punta (%s): proveedor que registra todo; caso, eventos, carta, PDF, correo, resumen y HTTP limpios', async via => {
    vi.stubEnv('MAINTENANCE', '0');
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-11T17:00:00Z'), correoSilencioso: true, permitidos: ['mariana@example.com'] });
    (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
    const repo = c.servicios.casos;
    const dicho = `Mi tarjeta 4111 / 1111 / 1111 / 1111, titular ${TITULAR}, saldo ${SALDO}; no hice esa compra de Cine Demo.`;
    // Todo lo que reciben el transcriptor y el modelo del Escucha REAL, y todo lo que registra el orquestador.
    const transcripciones: unknown[] = [];
    c.servicios.transcripcion = { transcribir: async audio => { transcripciones.push(audio); return dicho; } };
    const prompts: string[] = [];
    const modelo = modeloQue(llamada => { prompts.push(textoDe(llamada)); return { objeto: { ...casoEjemplo().relato!, transcripcion: undefined } }; });
    const registros: string[] = [];
    const http: unknown[] = [];
    const leerHttp = async (id: string) => {
      const r = await GET(new Request(`https://ejemplo.test/api/casos/${id}`), { params: Promise.resolve({ id }) });
      http.push(await r.json());
    };
    const creado = await repo.crear({
      tipo: 'cobro', pais: 'MX', persona: { nombre: 'Persona Demo', correo: 'mariana@example.com' },
      relatoEscrito: via === 'escrito' ? dicho : null,
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) },
      audio: via === 'audio' ? { mime: 'audio/webm', bytes: new Uint8Array([1]) } : null,
    });
    const orquestar = crearOrquestador({ ...crearAgentesFalsos(creado), escucha: crearEscucha(modelo) }, { registrar: l => registros.push(l) });
    const inicio = await repo.iniciarCorrida(creado.id);
    if (inicio.resultado !== 'iniciada') throw new Error(inicio.resultado);
    await orquestar(creado.id, inicio.runId, c.servicios);
    // Primera corrida: el relato nunca selecciona; cierra en error pidiendo elegir, con lo parcial guardado.
    const enError = (await repo.leer(creado.id))!;
    expect(enError.error?.codigo).toBe('COBRO_NO_ENCONTRADO');
    expect(enError.carta).toBeNull();
    await leerHttp(creado.id);
    // La persona marca el cobro; la vía sale de lo que contó (ya saneado).
    await repo.guardarDatos(creado.id, { respuestas: { senalados: [5] }, versionEsperada: enError.versionDatos });
    const segunda = await repo.iniciarCorrida(creado.id);
    if (segunda.resultado !== 'iniciada') throw new Error(segunda.resultado);
    await orquestar(creado.id, segunda.runId, c.servicios);
    const listo = (await repo.leer(creado.id))!;
    expect(listo.estado).toBe('listo_para_aprobar');
    expect(listo.cobro).toMatchObject({ via: 'banco', viaOrigen: 'relato', senalados: [5] });
    await leerHttp(creado.id);
    const documento = moduloCobro.documento(listo, listo.carta!);
    await c.aprobarYEnviar(creado.id, listo.carta!.version, c.servicios);
    const enviado = (await repo.leer(creado.id))!;
    await leerHttp(creado.id);
    // La transcripción recibe el audio (inherente); después, ningún prompt lleva el texto crudo.
    expect(transcripciones).toHaveLength(via === 'audio' ? 1 : 0);
    if (via === 'audio') expect(prompts.length).toBeGreaterThan(0);
    const salidas = JSON.stringify({
      prompts, registros, http, enError, caso: enviado, eventos: await repo.leerEventos(creado.id), documento,
      carta: textoCarta(enviado.carta!), correos: c.correo.enviados.map(e => ({ asunto: e.asunto, texto: e.texto, html: e.html })),
      publico: resumenDeCaso(enviado, 'https://example.test'),
    });
    for (const s of [...SENSIBLE, '1111 / 1111']) expect(salidas).not.toContain(s);
    expect(salidas).toContain('••••1111');
    vi.unstubAllEnvs();
  });

  it('el gancho sanearTextoPersona está conectado a taparDatos y es idempotente (PR #86)', () => {
    const sanear = moduloCobro.sanearTextoPersona!;
    expect(sanear(TRANSCRIPCION)).toBe(taparDatos(TRANSCRIPCION));
    expect(sanear(sanear(TRANSCRIPCION))).toBe(sanear(TRANSCRIPCION));
    for (const s of SENSIBLE) expect(sanear(TRANSCRIPCION)).not.toContain(s);
  });
});

describe('revisión #80 · 2 (bloqueante): una exclusión explícita no se convierte en selección', () => {
  it.each([
    'No reclamo los cargos de Tienda Centro, revisen los demás.',
    'Ese sí lo hice, el de Tienda Centro.',
    'Todo bien excepto Tienda Centro.',
  ])('«%s» pide elegir y no arma carta', async relato => {
    expect(niegaReclamo(relato)).toBe(true);
    const r = await correr(base({ relatoEscrito: relato, respuestas: { reconoceComercio: 'si' } }));
    expect(r.error?.codigo).toBe('COBRO_NO_ENCONTRADO');
    expect(r.resultado).toBeNull();
    expect(r.parcial.cobro?.anomalias.some(a => a.tipo === 'senalado')).toBe(false);
  });

  it('un duplicado detectado sin relato que lo nombre tampoco se reclama solo', async () => {
    const r = await correr(base({ relatoEscrito: 'Revisen mi estado de cuenta por favor.', respuestas: { reconoceComercio: 'si' } }));
    expect(r.error?.codigo).toBe('COBRO_NO_ENCONTRADO');
  });

  it.each([
    'Me cobraron dos veces en Tienda Centro.',
    'Me cobraron dos veces en Tienda Centro, pero no quiero que lo reclamen.',
    'No quiero que reclamen el cargo de Tienda Centro.',
    'Hay un cargo de $1,299.00 de Tienda Centro, no lo incluyas.',
    'No estoy seguro de qué es este cargo de Cine Demo.',
  ])('recotejo · 2: sin marcas manuales, «%s» no genera carta y no deja nada marcado', async relato => {
    for (const respuestas of [{}, { reconoceComercio: 'si' as const }]) {
      const r = await correr(base({ relatoEscrito: relato, respuestas }));
      expect(r.error?.codigo).toBe('COBRO_NO_ENCONTRADO');
      expect(r.resultado).toBeNull();
      expect(r.parcial.carta).toBeUndefined();
      expect(r.parcial.cobro?.anomalias.some(a => a.tipo === 'senalado')).toBe(false);
      const guardado = Caso.parse({ ...base({ relatoEscrito: relato, respuestas }), ...r.parcial, estado: 'error',
        error: { codigo: 'COBRO_NO_ENCONTRADO', mensaje: '¿Cuál?', agente: null } });
      expect(moduloCobro.datosFaltantes(guardado).map(d => d.campo)).toContain('senalados');
    }
  });

  it('el relato de voz tampoco selecciona: sin marca manual pide elegir', async () => {
    const r = await correr(base({ relatoEscrito: null, tieneAudio: true }), estadoCuentaDemo(HOY), true);
    expect(r.error?.codigo).toBe('COBRO_NO_ENCONTRADO');
  });

  it('lo dicho solo ordena las sugerencias: el comercio nombrado va primero, sin quedar marcado', async () => {
    const r = await correr(base({ relatoEscrito: 'Me cobraron dos veces en Tienda Centro.' }));
    const cobro = r.parcial.cobro!;
    expect(cobro.movimientos.find(m => m.n === cobro.senalados[0])?.comercio).toBe('Tienda Centro');
    expect(cobro.anomalias.some(a => a.tipo === 'senalado')).toBe(false);
  });

  it('con la marca manual sí hay carta', async () => {
    const r = await correr(base({ relatoEscrito: 'Me cobraron dos veces en Tienda Centro.', respuestas: { senalados: [4] } }));
    expect(r.resultado?.cambios.cobro).toMatchObject({ via: 'comercio', senalados: [4] });
  });
});

describe('revisión #80 · 3 (bloqueante): una carta, un comercio, solo sus cargos', () => {
  it('si la selección mezcla comercios, entra solo el primero elegido', async () => {
    const r = await correr(base({ respuestas: { senalados: [1, 5], reconoceComercio: 'si' } }));
    const { cobro, carta } = r.resultado!.cambios;
    expect(cobro).toMatchObject({ senalados: [1], montoReclamado: 642.5 });
    expect(carta!.destinatario).toBe('Atención a clientes de Super del Valle');
    expect(textoCarta(carta!)).not.toMatch(/Cine Demo|\$149\.00|\$791\.50/);
  });
});

describe('revisión #80 · 6: una carta larga conserva cada fila reclamada', () => {
  it('cinco cargos de un comercio con nombre largo caben con fecha y monto', async () => {
    const larga = estadoCuentaDemo(HOY);
    larga.movimientos = Array.from({ length: 5 }, (_, i) => ({
      n: i + 1, fecha: `2026-12-0${i + 1}`, comercio: 'Comercio de demostracion con una descripcion bastante extensa y sucursal central',
      comercioNormalizado: 'DEMO', monto: 10 + i, moneda: 'MXN' as const,
    }));
    const r = await correr(base({ respuestas: { senalados: [1, 2, 3, 4, 5], reconoceComercio: 'no' } }), larga);
    const bloque = r.resultado!.cambios.carta!.bloqueCompra;
    expect(bloque.length).toBeLessThanOrEqual(400);
    for (const m of ['$10.00', '$11.00', '$12.00', '$13.00', '$14.00']) expect(bloque).toContain(m);
    expect(bloque).not.toMatch(/por un total de/);
  });
});

describe('revisión #80 · 7 y 8: el validador mira solo las filas elegidas y números en grupos', () => {
  it('rechaza un monto de otra fila y una tarjeta separada con barras o espacios', async () => {
    const r = await correr(base({ respuestas: { senalados: [5], reconoceComercio: 'no' } }));
    const caso = Caso.parse({ ...base(), ...r.resultado!.cambios, estado: 'listo_para_aprobar' });
    expect(moduloCobro.validarCarta(caso, HOY)).toEqual([]);
    const conMonto = { ...caso, carta: { ...caso.carta!, parrafoPeticion: 'Solicito la aclaración de $800.00 MXN.' } };
    expect(moduloCobro.validarCarta(conMonto, HOY).map(p => p.tipo)).toContain('dato_incorrecto');
    for (const tarjeta of ['4111/1111/1111/1111', '4111 1111 1111 1111', '４１１１-１１１１-１１１１-１１１１']) {
      const conTarjeta = { ...caso, carta: { ...caso.carta!, parrafoFalla: `Cuenta ${tarjeta}.` } };
      expect(moduloCobro.validarCarta(conTarjeta, HOY).map(p => p.tipo)).toContain('dato_personal_de_mas');
    }
  });
});

describe('revisión #80 · 9: la queja ante Condusef no inventa la fecha de presentación', () => {
  it('deja un marcador en vez de afirmar que la persona ya presentó la solicitud hoy', async () => {
    const r = await correr(base({ respuestas: { senalados: [5], reconoceComercio: 'no' } }));
    const texto = r.resultado!.cambios.escalamiento!.texto;
    expect(texto).toContain(FECHA_PRESENTACION);
    expect(texto).not.toMatch(/El 11 de diciembre de 2026 presenté/);
  });
});
