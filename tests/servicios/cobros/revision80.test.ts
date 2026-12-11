// Sondas de la revisión cruzada del PR #80, convertidas en pruebas. Cada bloque nombra su hallazgo.
import { describe, expect, it } from 'vitest';
import { Caso, textoCarta, type LecturaMovimientos } from '@/contracts';
import { crearContenedorFalso } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { resumenDeCaso } from '@/services/resumen';
import type { CambiosCorrida, ContextoTipo } from '@/services/tipos';
import { moduloCobro } from '@/services/tipos/cobro';
import { cifrasLargas, niegaReclamo, taparDatos } from '@/services/tipos/cobro/borde';
import { estadoCuentaDemo } from '@/services/tipos/cobro/demo';
import { FECHA_PRESENTACION } from '@/services/tipos/cobro/escalamiento';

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

  it('el relato guardado, los eventos y la carta no llevan los datos; el audio resuelve la vía en la misma corrida (10)', async () => {
    const r = await correr(base({ relatoEscrito: null, tieneAudio: true, respuestas: { senalados: [5] } }), estadoCuentaDemo(HOY), true);
    expect(r.error).toBeNull();
    expect(r.resultado?.estado).toBe('listo_para_aprobar');
    expect(r.resultado?.cambios.cobro).toMatchObject({ via: 'banco', viaOrigen: 'relato', senalados: [5] });
    const todo = JSON.stringify({ parcial: r.parcial, eventos: r.eventos, cambios: r.resultado?.cambios });
    for (const s of SENSIBLE) expect(todo).not.toContain(s);
    expect(cifrasLargas(todo.replace(/"\d{4}-\d{2}-\d{2}"/g, ''))).toEqual([]);
  });

  it('con orquestador y repositorio reales: caso, eventos, documento del PDF, correo y resumen público quedan limpios', async () => {
    const c = crearContenedorFalso({ ahora: () => new Date('2026-12-11T17:00:00Z'), correoSilencioso: true, permitidos: ['mariana@example.com'] });
    const repo = c.servicios.casos;
    const creado = await repo.crear({
      tipo: 'cobro', pais: 'MX', persona: { nombre: 'Persona Demo', correo: 'mariana@example.com' }, relatoEscrito: null,
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: { mime: 'audio/webm', bytes: new Uint8Array([1]) },
    });
    const inicio = await repo.iniciarCorrida(creado.id);
    expect(inicio.resultado).toBe('iniciada');
    if (inicio.resultado !== 'iniciada') return;
    const falsos = crearAgentesFalsos(creado);
    await crearOrquestador({ ...falsos, escucha: async () => ({ ...casoEjemplo().relato!, transcripcion: TRANSCRIPCION }) }, { registrar: () => {} })(
      creado.id, inicio.runId, c.servicios);
    const listo = (await repo.leer(creado.id))!;
    expect(listo.estado).toBe('listo_para_aprobar');
    // El audio resolvió el cobro y la vía; el relato no queda guardado o queda saneado.
    expect(listo.cobro).toMatchObject({ via: 'banco', senalados: [5] });
    const documento = moduloCobro.documento(listo, listo.carta!);
    await c.aprobarYEnviar(creado.id, listo.carta!.version, c.servicios);
    const enviado = (await repo.leer(creado.id))!;
    const salidas = JSON.stringify({
      caso: enviado, eventos: await repo.leerEventos(creado.id), documento, carta: textoCarta(enviado.carta!),
      correos: c.correo.enviados.map(e => ({ asunto: e.asunto, texto: e.texto, html: e.html })),
      publico: resumenDeCaso(enviado, 'https://example.test'),
    });
    for (const s of SENSIBLE) expect(salidas).not.toContain(s);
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

  it('un relato afirmativo sigue contando como selección', async () => {
    const r = await correr(base({ relatoEscrito: 'Me cobraron dos veces en Tienda Centro.' }));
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
