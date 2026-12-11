import { describe, expect, it } from 'vitest';
import { CompensacionVuelo, type SituacionVuelo } from '@/contracts';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';
import {
  calcularCompensacionVuelo, minimoEnCentavos, type CompensacionCalculada, type OpcionesCalculoVuelo,
} from '@/services/vuelos/calcular';

const ruta = { paisOrigen: 'MX', paisDestino: 'MX' };
const boleto: SituacionVuelo = {
  tipo: 'cancelacion', minutosRetraso: null, causa: 'tecnica', eleccion: 'reembolso',
  precioBoleto: 1749, parteNoRealizada: null,
};
function calcular(datos: Partial<SituacionVuelo> = {}, opciones = ruta): CompensacionCalculada {
  const r = calcularCompensacionVuelo({ ...boleto, ...datos }, opciones);
  expect(r.error).toBeNull();
  if (!r.compensacion) throw new Error('Se esperaba compensación');
  expect(CompensacionVuelo.safeParse(r.compensacion).success).toBe(true);
  return r.compensacion;
}
function invalida(datos: Record<string, unknown>, codigo: string, campo: string) {
  const r = calcularCompensacionVuelo({ ...boleto, ...datos } as Partial<SituacionVuelo>, ruta);
  expect(r).toMatchObject({ compensacion: null, error: { codigo, campo, seRecupera: true } });
}

describe('Vuelos MX: mínimos legales y naturaleza de cada concepto', () => {
  it('EV-73: cancelación técnica, reintegro de $1,749.00 e indemnización de $437.25', () => {
    const r = calcular();
    expect(r.tramo).toBe('cancelacion');
    expect(r.condicionada).toBe(false);
    expect(r.formula).toBe('25 % × $1,749.00 = $437.25');
    expect(r.conceptos).toMatchObject([
      { tipo: 'indemnizacion_minima', porcentaje: 25, monto: 437.25, montoCentavos: 43725, base: 1749, naturaleza: 'dinero' },
      { tipo: 'reintegro', monto: 1749, montoCentavos: 174900 },
    ]);
    expect(r.normas).toEqual(['mx-lac47bis-vi', 'mx-lac47bis-pago']);
    expect(r.avisos.join(' ')).toContain('diez días naturales');
  });

  it('EV-74: 3 h, descuento para vuelo posterior, sin presentarlo como dinero', () => {
    const r = calcular({ tipo: 'retraso', minutosRetraso: 180 });
    expect(r.formula).toBe('7,5 % × $1,749.00 = $131.18');
    expect(r.conceptos).toMatchObject([
      { tipo: 'descuento_minimo', porcentaje: 7.5, monto: 131.18, montoCentavos: 13118, naturaleza: 'descuento_vuelo_posterior' },
    ]);
    expect(r.conceptos[0]?.texto).toContain('descuento para un vuelo posterior al mismo destino');
    expect(r.conceptos[0]?.texto).not.toMatch(/pago|efectivo|te deben/i);
  });

  it.each(['cancelacion', 'retraso'] as const)('EV-75: %s con sustituto tiene asistencia sin 25 %%', tipo => {
    const r = calcular({ tipo, minutosRetraso: tipo === 'retraso' ? 300 : null, eleccion: 'vuelo_sustituto' });
    expect(r.conceptos).toHaveLength(1);
    expect(r.conceptos[0]).toMatchObject({ tipo: 'asistencia', monto: null, montoCentavos: null, naturaleza: 'servicio' });
    expect(r.conceptos[0]?.texto).toMatch(/primer vuelo disponible.*comunicaciones.*alimentos.*hospedaje.*traslados/);
    expect(r.normas).not.toContain('mx-lac47bis-pago');
  });

  it('fecha posterior incluye indemnización y transporte, sin reintegro', () => {
    const r = calcular({ eleccion: 'fecha_posterior' });
    expect(r.conceptos.map(c => c.tipo)).toEqual(['indemnizacion_minima', 'asistencia']);
    expect(r.conceptos[0]?.monto).toBe(437.25);
    expect(r.conceptos[1]?.texto).toContain('fecha posterior');
  });

  it.each(['reembolso', 'fecha_posterior'] as const)('cancelación parcial con %s usa parte no realizada', eleccion => {
    const r = calcular({ parteNoRealizada: 1000, eleccion });
    expect(r.formula).toBe('25 % × $1,000.00 = $250.00');
    expect(r.conceptos[0]?.base).toBe(1000);
    expect(r.conceptos.find(c => c.tipo === 'reintegro')?.monto).toBe(eleccion === 'reembolso' ? 1000 : undefined);
  });

  it.each([180, 241])('R12: retraso de %i usa boleto entero aunque venga una parte no realizada', minutosRetraso => {
    const r = calcular({ tipo: 'retraso', minutosRetraso, parteNoRealizada: 1000 });
    expect(r.conceptos[0]?.base).toBe(1749);
    expect(r.conceptos[0]?.monto).toBe(minutosRetraso === 180 ? 131.18 : 437.25);
  });
});

describe('EV-76 / EV-123: bordes exactos cotejados por L0', () => {
  it.each([
    [0, 'menos_de_1h', null], [59, 'menos_de_1h', null], [60, 'menos_de_1h', null],
    [61, 'de_1_a_2h', null], [119, 'de_1_a_2h', null], [120, 'de_1_a_2h', null],
    [121, 'de_2_a_4h', 131.18], [239, 'de_2_a_4h', 131.18],
    [240, 'exactamente_4h', null], [241, 'mas_de_4h', 437.25],
  ])('%i min → %s, monto %s', (minutosRetraso, tramo, monto) => {
    const r = calcular({ tipo: 'retraso', minutosRetraso });
    expect(r.tramo).toBe(tramo);
    expect(r.conceptos[0]?.monto ?? null).toBe(monto);
    expect(r.bordeSinRegla).toBe(minutosRetraso === 240);
  });

  it.each([61, 90, 120])('%i min: la naturaleza es la política de la aerolínea, no un servicio', minutosRetraso => {
    const r = calcular({ tipo: 'retraso', minutosRetraso });
    expect(r.conceptos).toMatchObject([{ tipo: 'asistencia', monto: null, naturaleza: 'politica_aerolinea' }]);
  });

  it.each(['tecnica', 'no_informada'] as const)('bajo 60 min no salen avisos sobre la causa (%s)', causa => {
    const r = calcular({ tipo: 'retraso', minutosRetraso: 30, causa });
    expect(r.avisos.join(' ')).not.toMatch(/causa/i);
    expect(r.avisos).toHaveLength(1);
  });

  it('240 minutos no exige elegir una opción de cancelación ni calcula cifra', () => {
    const r = calcular({ tipo: 'retraso', minutosRetraso: 240, eleccion: 'no_eligio' });
    expect(r.conceptos).toEqual([]);
    expect(r.formula).toContain('Sin cifra');
    expect(r.avisos.join(' ')).toContain('Borde sin regla');
    expect(r.normas).toEqual(['mx-lac47bis-v-a', 'mx-lac47bis-v-b']);
  });
});

describe('Causas: atribuible, ajena y no informada', () => {
  it.each(['tecnica', 'operacion'] as const)('%s habilita el cálculo sin marcar simulación', causa => {
    expect(calcular({ causa }).condicionada).toBe(false);
  });

  it.each(['clima', 'autoridad'] as const)('EV-77: %s no entrega ninguna cifra', causa => {
    const r = calcular({ causa, eleccion: 'no_eligio' });
    expect(r.tramo).toBe('causa_no_atribuible');
    expect(r.conceptos).toEqual([]);
    expect(r.formula).toContain('Sin cifra');
    expect(JSON.stringify(r)).not.toMatch(/\$|25 %|7,5 %/);
  });

  it.each([null, 119, 180, 240, 241])('EV-124: no informada, minutos %s → condicionada', minutosRetraso => {
    const r = calcular({ causa: 'no_informada', tipo: minutosRetraso === null ? 'cancelacion' : 'retraso', minutosRetraso });
    expect(r.condicionada).toBe(true);
    expect(r.avisos.join(' ')).toMatch(/Si la causa es de la aerolínea.*causa por escrito/);
    r.conceptos.forEach(c => expect(c.texto).toContain('Si la causa es de la aerolínea'));
  });

  it.each([
    [{}, 'Si la causa es de la aerolínea: 25 % × $1,749.00 = $437.25'],
    [{ tipo: 'retraso', minutosRetraso: 180 }, 'Si la causa es de la aerolínea: 7,5 % × $1,749.00 = $131.18'],
  ] as const)('R12: con causa no informada la fórmula también lleva la condición (%o)', (datos, formula) => {
    const r = calcular({ causa: 'no_informada', ...datos });
    expect(r.formula).toBe(formula);
    expect(r.conceptos[0]?.formula).toBe(formula);
    expect(r.formula.length).toBeLessThanOrEqual(120);
    expect(calcular({ causa: 'no_informada', precioBoleto: 999999999.99 }).formula.length).toBeLessThanOrEqual(120);
  });

  it.each(['vuelo_sustituto', 'fecha_posterior'] as const)('no informada condiciona también %s', eleccion => {
    const r = calcular({ causa: 'no_informada', eleccion });
    r.conceptos.forEach(c => expect(c.texto).toContain('Si la causa es de la aerolínea'));
  });
});

describe('Centavos enteros: el mínimo legal es el techo («no inferior a»)', () => {
  it.each([
    [1749, 43725, 13118], [0.01, 1, 1], [0.02, 1, 1], [0.06, 2, 1],
    [0.2, 5, 2], [1.005, 26, 8], [1.015, 26, 8], [100.1, 2503, 751], [10.02, 251, 76],
  ])('boleto %s → 25 %%: %i centavos; 7,5 %%: %i centavos', (precioBoleto, indemnizacion, descuento) => {
    expect(calcular({ precioBoleto }).conceptos[0]?.montoCentavos).toBe(indemnizacion);
    expect(calcular({ precioBoleto, tipo: 'retraso', minutosRetraso: 180 }).conceptos[0]?.montoCentavos).toBe(descuento);
  });

  it('7,5 % × $10.02 = $0.7515: el mínimo pagable es $0.76, no $0.75', () => {
    expect(minimoEnCentavos(1002n, 75n, 1000n)).toBe(76n);
    expect(calcular({ precioBoleto: 10.02, tipo: 'retraso', minutosRetraso: 180 }).formula).toBe('7,5 % × $10.02 = $0.76');
  });

  it.each([0.01, 0.005, 0.06])('nunca muestra un mínimo de $0.00 (boleto %s)', precioBoleto => {
    for (const datos of [{ precioBoleto }, { precioBoleto, tipo: 'retraso' as const, minutosRetraso: 180 }]) {
      const r = calcularCompensacionVuelo({ ...boleto, ...datos }, ruta);
      if (r.compensacion) {
        r.compensacion.conceptos.forEach(c => expect(c.montoCentavos === null || c.montoCentavos > 0).toBe(true));
        expect(JSON.stringify(r.compensacion)).not.toContain('$0.00');
      } else {
        expect(r.error.codigo).toBe('FALTA_PRECIO_BOLETO');
      }
    }
  });

  it('mantiene centavos exactos con importes grandes', () => {
    const r = calcular({ precioBoleto: 999999999.99 });
    expect(r.conceptos[0]?.montoCentavos).toBe(25000000000);
    expect(r.formula).toBe('25 % × $999,999,999.99 = $250,000,000.00');
  });
});

describe('Datos inválidos: errores recuperables, sin excepciones', () => {
  it.each([null, undefined, 0, -1, NaN, Infinity, -Infinity, Number.MAX_VALUE, 1e-7, '1749'])('EV-78: precio %s', precioBoleto => {
    invalida({ precioBoleto }, 'FALTA_PRECIO_BOLETO', 'precioBoleto');
  });
  it.each([null, undefined, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '120'])('duración %s', minutosRetraso => {
    invalida({ tipo: 'retraso', minutosRetraso }, 'FALTA_DURACION_RETRASO', 'minutosRetraso');
  });
  it.each([null, undefined, 'toString', 'constructor', '__proto__', 'atribuible', 1, {}])('causa %s', causa => {
    invalida({ causa }, 'FALTA_CAUSA', 'causa');
  });
  it.each([null, undefined, 'no_eligio', 'toString', 'constructor', '__proto__', {}, 1])('elección %s', eleccion => {
    invalida({ eleccion }, 'FALTA_ELECCION', 'eleccion');
    invalida({ tipo: 'retraso', minutosRetraso: 241, eleccion }, 'FALTA_ELECCION', 'eleccion');
  });
  it.each([0, -1, NaN, Infinity, 1750, '1000'])('parte no realizada %s', parteNoRealizada => {
    invalida({ parteNoRealizada }, 'FALTA_PRECIO_BOLETO', 'parteNoRealizada');
  });
  it.each([null, undefined, 'toString', 'constructor', 'otro'])('tipo %s: se pregunta qué pasó, con texto propio', tipo => {
    invalida({ tipo }, 'FALTA_DURACION_RETRASO', 'tipo');
    const r = calcularCompensacionVuelo({ ...boleto, tipo } as Partial<SituacionVuelo>, ruta);
    expect(r.error?.mensaje).toMatch(/retrasó o lo cancelaron/);
    expect(r.error?.mensaje).not.toMatch(/nombre|correo|foto/);
  });
  it.each([null, undefined])('situación %s', entrada => {
    expect(calcularCompensacionVuelo(entrada, ruta).error?.codigo).toBe('FALTA_DURACION_RETRASO');
  });
  it.each([
    { paisOrigen: 'MX', paisDestino: 'US' }, { paisOrigen: 'CL', paisDestino: 'MX' },
    { paisOrigen: 'toString', paisDestino: 'MX' }, { paisOrigen: 'MX' }, {}, null, undefined,
  ])('EV-81: ruta fuera de alcance o sin confirmar %s', opciones => {
    const r = calcularCompensacionVuelo(boleto, opciones as OpcionesCalculoVuelo);
    expect(r).toMatchObject({ compensacion: null, error: { codigo: 'VUELO_FUERA_DE_ALCANCE', seRecupera: true } });
  });
});

describe('Trazabilidad, redacción prudente y determinismo', () => {
  it.each([
    {}, { eleccion: 'fecha_posterior' }, { eleccion: 'vuelo_sustituto' },
    { tipo: 'retraso', minutosRetraso: 119 }, { tipo: 'retraso', minutosRetraso: 180 },
    { tipo: 'retraso', minutosRetraso: 240 }, { tipo: 'retraso', minutosRetraso: 241 },
    { causa: 'clima' }, { causa: 'no_informada' },
  ] satisfies Partial<SituacionVuelo>[])('cada resultado cita las normas y conserva el contrato: %s', datos => {
    const r = calcular(datos);
    expect(r.fundamentos.map(f => f.id)).toEqual(r.normas);
    r.fundamentos.forEach(f => {
      const norma = NORMAS_VUELOS_MX.find(n => n.id === f.id);
      expect(f.cita).toBe(norma?.cita);
      expect(f.fuenteUrl).toBe(norma?.fuenteUrl);
      expect(f.fuenteUrl).toMatch(/^https:\/\//);
      expect(f.id).toMatch(/^mx-lac/);
    });
    // EV-82: el núcleo entrega textos prudentes; las pantallas quedan para la integración.
    r.conceptos.forEach(c => expect(c.texto.toLowerCase()).toContain('podrías tener derecho a al menos'));
    if (r.conceptos.some(c => c.monto !== null)) expect(r.avisos.join(' ').toLowerCase()).toContain('si la causa es de la aerolínea');
  });

  it('misma entrada congelada da el mismo resultado, sin mutación ni referencias compartidas', () => {
    const entrada = Object.freeze({ ...boleto });
    const opciones = Object.freeze({ ...ruta });
    const primero = calcularCompensacionVuelo(entrada, opciones);
    const segundo = calcularCompensacionVuelo(entrada, opciones);
    expect(primero).toEqual(segundo);
    primero.compensacion?.conceptos.pop();
    primero.compensacion?.fundamentos.pop();
    expect(calcularCompensacionVuelo(entrada, opciones)).toEqual(segundo);
  });
});
