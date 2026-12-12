import { describe, expect, it } from 'vitest';
import { Anomalia } from '@/contracts';
import { detectarAnomalias, resolverViaCobro, type DeteccionCobros, type MovimientoCentavos } from '@/services/cobros';

const HOY = '2026-12-11';
const fila = (cambios: Partial<MovimientoCentavos> = {}): MovimientoCentavos => ({
  n: 1, fecha: '2026-11-01', comercio: 'Tienda Centro', comercioNormalizado: 'TIENDA CENTRO',
  montoCentavos: 129900, moneda: 'MXN', ...cambios,
});
function detectar(movimientos: MovimientoCentavos[], datos = {}): DeteccionCobros {
  const r = detectarAnomalias({ movimientos, ...datos }, HOY);
  expect(r.error).toBeNull();
  if (!r.deteccion) throw new Error('Se esperaba detección');
  for (const a of r.deteccion.anomalias) expect(Anomalia.safeParse(a).success).toBe(true);
  return r.deteccion;
}
const tipos = (d: DeteccionCobros) => d.anomalias.map(a => a.tipo);

describe('detección determinista de cobros', () => {
  it('EV-84: dos cargos el mismo día, alta, sin reclamarlos hasta recibir señal', () => {
    const r = detectar([fila(), fila({ n: 2 })]);
    expect(r.anomalias).toEqual([{ tipo: 'duplicado', movimientos: [1, 2], confianza: 'alta',
      texto: 'Filas 1, 2: mismo comercio, importe y moneda el mismo día.' }]);
    expect(r.senalados).toEqual([]);
    expect(r.montoReclamadoCentavos).toBe(0);
  });
  it('el lapso del duplicado se lee natural: «el mismo día», «en 1 día», «en 3 días»; nunca «en 0 días»', () => {
    const texto = (dias: number) => detectar([fila(), fila({ n: 2, fecha: `2026-11-0${1 + dias}` })]).anomalias[0]!.texto;
    expect(texto(0)).toBe('Filas 1, 2: mismo comercio, importe y moneda el mismo día.');
    expect(texto(1)).toBe('Filas 1, 2: mismo comercio, importe y moneda en 1 día. Puede ser una preautorización y su cargo.');
    expect(texto(3)).toBe('Filas 1, 2: mismo comercio, importe y moneda en 3 días. Puede ser una preautorización y su cargo.');
    for (const dias of [0, 1, 2, 3]) expect(texto(dias)).not.toMatch(/en 0 días|en 1 días/);
  });
  it.each([[1, true], [2, true], [3, true], [4, false]])('duplicado a %i días: %s', (dias, duplicado) => {
    const r = detectar([fila(), fila({ n: 2, fecha: `2026-11-0${1 + dias}` })]);
    expect(tipos(r).includes('duplicado')).toBe(duplicado);
    if (duplicado) expect(r.anomalias[0]?.confianza).toBe('media');
  });
  it.each([[26, false], [27, true], [30, true], [33, true], [34, false]])('recurrente a %i días: %s', (dias, recurrente) => {
    const fecha = new Date(Date.parse('2026-10-15T00:00:00Z') + dias * 86400000).toISOString().slice(0, 10);
    const r = detectar([fila({ fecha: '2026-10-15' }), fila({ n: 2, fecha })]);
    expect(tipos(r).includes('recurrente')).toBe(recurrente);
    expect(tipos(r)).not.toContain('duplicado');
    expect(r.montoReclamadoCentavos).toBe(0);
  });
  it('EV-85: dos cargos a 30 días son recurrentes y ofrecen Cancela a tiempo', () => {
    expect(detectar([fila(), fila({ n: 2, fecha: '2026-12-01' })]).anomalias[0]).toMatchObject({
      tipo: 'recurrente', confianza: 'media', texto: expect.stringContaining('Cancela a tiempo'),
    });
  });
  it('no llama recurrente a dos fechas del mismo mes aunque disten 27 días', () => {
    expect(tipos(detectar([fila(), fila({ n: 2, fecha: '2026-11-28' })]))).toEqual([]);
  });
  it.each([
    { comercio: 'Tienda Norte', comercioNormalizado: 'TIENDA NORTE' },
    { montoCentavos: 129901 }, { moneda: 'CLP' as const },
  ])('EV-86: una diferencia real evita el duplicado (%j)', diferencia => {
    expect(tipos(detectar([fila(), fila({ n: 2, ...diferencia })]))).toEqual([]);
  });
  it('normaliza caja, acentos y espacios; usa el normalizado extraído', () => {
    expect(tipos(detectar([fila({ comercioNormalizado: 'TIÉNDA  CENTRO' }), fila({ n: 2, comercioNormalizado: ' tienda centro ' })]))).toEqual(['duplicado']);
  });
  it('EV-87: comercio señalado con duplicado cuenta un solo importe', () => {
    const r = detectar([fila(), fila({ n: 2 })], { senal: { comercio: 'tienda centro' } });
    expect(r.senalados).toEqual([2]);
    expect(r.montoReclamadoCentavos).toBe(129900);
    expect(r.anomalias.filter(a => a.tipo === 'senalado')).toHaveLength(1);
  });
  it('tres copias reclaman dos, sin sumar pares duplicados', () => {
    const r = detectar([fila(), fila({ n: 2 }), fila({ n: 3 })], { senal: { comercio: 'Tienda Centro' } });
    expect(r.senalados).toEqual([2, 3]);
    expect(r.montoReclamadoCentavos).toBe(259800);
  });
  it('señal de importe exacto tiene alta; diferencia de un centavo no coincide', () => {
    expect(detectar([fila()], { senal: { montoCentavos: 129900 } }).anomalias[0]).toMatchObject({ tipo: 'senalado', confianza: 'alta' });
    expect(detectarAnomalias({ movimientos: [fila()], senal: { montoCentavos: 129901 } }, HOY).error?.codigo).toBe('COBRO_NO_ENCONTRADO');
  });
  it('la señal con comercio e importe exige ambos y pregunta si no coinciden', () => {
    expect(detectarAnomalias({ movimientos: [fila()], senal: { comercio: 'Tienda Norte', montoCentavos: 129900 } }, HOY).error?.codigo).toBe('COBRO_NO_ENCONTRADO');
  });
  it('manda la selección manual aunque el detector o la señal no encuentren el cobro', () => {
    expect(detectar([fila(), fila({ n: 2, montoCentavos: 120 })], {
      senal: { comercio: 'Tienda Norte' }, senalados: [2],
    })).toMatchObject({ senalados: [2], montoReclamadoCentavos: 120 });
  });
  it('ignora abonos y cero sin producir anomalías ni reclamarlos', () => {
    expect(detectar([fila(), fila({ n: 2, montoCentavos: -129900 }), fila({ n: 3, montoCentavos: 0 })])).toMatchObject({
      movimientos: [fila()], anomalias: [], senalados: [], montoReclamadoCentavos: 0,
    });
  });
  it('no muta filas congeladas y es independiente del orden de entrada', () => {
    const a = Object.freeze(fila()), b = Object.freeze(fila({ n: 2 }));
    const antes = JSON.stringify([a, b]);
    expect(detectar([a, b])).toEqual(detectar([b, a]));
    expect(JSON.stringify([a, b])).toBe(antes);
  });
  it('acepta cuarenta filas y no recorta silenciosamente hallazgos', () => {
    const r = detectar(Array.from({ length: 40 }, (_, n) => fila({ n, montoCentavos: 100 + n })));
    expect(r.movimientos).toHaveLength(40);
  });
});

describe('entradas recuperables y datos sensibles', () => {
  it.each([null, undefined, [], 42, 'texto'])('rechaza entrada no objeto: %j', entrada => {
    expect(detectarAnomalias(entrada, HOY)).toMatchObject({ deteccion: null, error: { seRecupera: true } });
  });
  it.each([[], [fila({ montoCentavos: -1 })]].map(movimientos => ({ movimientos })))('sin cargos positivos devuelve CAPTURA_SIN_MOVIMIENTOS', ({ movimientos }) => {
    expect(detectarAnomalias({ movimientos }, HOY).error?.codigo).toBe('CAPTURA_SIN_MOVIMIENTOS');
  });
  it.each([
    { n: -1 }, { n: 0.5 }, { n: 100000000 }, { montoCentavos: 1.1 }, { montoCentavos: NaN },
    { montoCentavos: Infinity }, { montoCentavos: Number.MAX_SAFE_INTEGER + 1 },
    { fecha: '2026-02-30' }, { fecha: '2026-12-12' }, { fechaCorte: '2026-10-31' }, { fechaCorte: '2026-12-12' },
    { comercio: '' }, { comercioNormalizado: ' ' }, { comercio: 'x'.repeat(81) },
  ])('rechaza fila inválida %j', datos => {
    expect(detectarAnomalias({ movimientos: [fila(datos)] }, HOY)).toMatchObject({ deteccion: null, error: { seRecupera: true } });
  });
  it.each(['toString', '__proto__', 'constructor', 'USD'])('moneda cerrada: %s', moneda => {
    expect(detectarAnomalias({ movimientos: [{ ...fila(), moneda }] }, HOY).error?.codigo).toBe('DATO_INVALIDO');
  });
  it.each(['12345678', '1234 5678 9012 3456', '1234-5678-9012-3456', '12.345.678', '12\u200b34567890', '１２３４５６７８', '١٢٣٤٥٦٧٨'])('EV-90: rechaza secuencia sensible sin reflejarla: %s', secreto => {
    const r = detectarAnomalias({ movimientos: [fila({ comercio: `Comercio ${secreto}` })] }, HOY);
    expect(r.error?.codigo).toBe('DATO_SENSIBLE');
    expect(JSON.stringify(r)).not.toContain(secreto);
  });
  it('solo acepta los últimos cuatro dígitos y no admite campos extra de cuenta', () => {
    expect(detectar([fila({ ultimosCuatro: '0123' })]).movimientos[0]?.ultimosCuatro).toBe('0123');
    for (const ultimosCuatro of ['123', '12345', '1234567890123456', 1234]) {
      expect(detectarAnomalias({ movimientos: [fila()], ultimosCuatro }, HOY).error?.codigo).toBe('DATO_SENSIBLE');
    }
    const r = detectarAnomalias({ movimientos: [{ ...fila(), numeroCuenta: '1234567890123456' }] }, HOY);
    expect(r.error?.codigo).toBe('DATO_NO_PERMITIDO');
    expect(JSON.stringify(r)).not.toContain('1234567890123456');
  });
  it.each([[1, 1], [7], [], [1.1], [1, 2, 3, 4, 5, 6]].map(senalados => ({ senalados })))('selección inválida %j', ({ senalados }) => {
    expect(detectarAnomalias({ movimientos: [fila()], senalados }, HOY).error?.codigo).toBe('DATO_INVALIDO');
  });
  it('no suma importes inseguros y conserva la detección con más de cinco copias', () => {
    expect(detectarAnomalias({ movimientos: [fila({ montoCentavos: Number.MAX_SAFE_INTEGER }), fila({ n: 2, montoCentavos: Number.MAX_SAFE_INTEGER })], senalados: [1, 2] }, HOY).error?.codigo).toBe('SELECCION_INVALIDA');
    expect(detectarAnomalias({ movimientos: Array.from({ length: 7 }, (_, n) => fila({ n })) }, HOY).deteccion).toMatchObject({ senalados: [], montoReclamadoCentavos: 0 });
  });
  it('rechaza filas repetidas y más de cuarenta movimientos', () => {
    expect(detectarAnomalias({ movimientos: [fila(), fila()] }, HOY).error?.codigo).toBe('DATO_INVALIDO');
    expect(detectarAnomalias({ movimientos: Array.from({ length: 41 }, (_, n) => fila({ n })) }, HOY).error?.codigo).toBe('DATO_INVALIDO');
  });
  it('nunca suma pesos de países distintos', () => {
    expect(detectarAnomalias({ movimientos: [fila(), fila({ n: 2, moneda: 'CLP' })], senalados: [1, 2] }, HOY).error?.codigo).toBe('MONEDA_INCONSISTENTE');
  });
  it('el error de cobro no encontrado ofrece filas saneadas para seleccionar', () => {
    expect(detectarAnomalias({ movimientos: [fila()], senal: { comercio: 'Tienda Norte' } }, HOY).error).toMatchObject({
      codigo: 'COBRO_NO_ENCONTRADO', movimientos: [fila()],
    });
  });
  it.each([null, {}, { comercio: '' }, { montoCentavos: 1.5 }, { montoCentavos: 0 }, { cuenta: '123456789' }])('señal inválida %j', senal => {
    expect(detectarAnomalias({ movimientos: [fila()], senal }, HOY).error?.seRecupera).toBe(true);
  });
  it('hoy inválido nunca lanza una excepción', () => {
    expect(detectarAnomalias({ movimientos: [fila()] }, 'invalido').error?.codigo).toBe('FECHA_INVALIDA');
  });
});

describe('vías del cobro', () => {
  it('EV-87: compra reconocida va al comercio', () => {
    expect(resolverViaCobro({ reconoceComercio: 'si' }).resultado).toMatchObject({ via: 'comercio', viaOrigen: 'relato' });
  });
  it('EV-88: compra no reconocida va al banco', () => {
    expect(resolverViaCobro({ reconoceComercio: 'no', origen: 'persona' }).resultado).toMatchObject({ via: 'banco', viaOrigen: 'persona' });
  });
  it('EV-89: duda va al banco por defecto y explica por qué', () => {
    expect(resolverViaCobro({ reconoceComercio: 'no_seguro' }).resultado).toMatchObject({
      via: 'banco', viaOrigen: 'por_defecto', texto: expect.stringContaining('cuidar el plazo más corto'),
    });
  });
  it('sin respuesta pregunta si le compró', () => {
    expect(resolverViaCobro({}).error?.codigo).toBe('FALTA_RECONOCE_COMERCIO');
  });
  it.each(['toString', '__proto__', 'constructor', 'tal_vez'])('rechaza enum heredado o inválido %s', valor => {
    expect(resolverViaCobro({ reconoceComercio: valor }).error?.codigo).toBe('DATO_INVALIDO');
    expect(resolverViaCobro({ reconoceComercio: 'si', origen: valor }).error?.codigo).toBe('DATO_INVALIDO');
  });
});
