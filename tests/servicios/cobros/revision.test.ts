import { describe, expect, it } from 'vitest';
import { Anomalia } from '@/contracts';
import { calcularPlazosCobro, detectarAnomalias, type MovimientoCentavos } from '@/services/cobros';

const HOY = '2026-12-11';
const fila = (n: number, datos: Partial<MovimientoCentavos> = {}): MovimientoCentavos => ({
  n, fecha: '2026-12-02', comercio: 'Tienda Centro', comercioNormalizado: 'TIENDA CENTRO',
  montoCentavos: 129900, moneda: 'MXN', ...datos,
});

describe('regresiones de revisión PR72, casos A–F', () => {
  it('A: un duplicado y otra compra legítima del mismo comercio reclaman solo la copia extra', () => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2), fila(3, { fecha: '2026-11-15', montoCentavos: 50000 })], senal: { comercio: 'Tienda Centro' } }, HOY);
    expect(r.error).toBeNull();
    expect(r.deteccion).toMatchObject({ senalados: [2], montoReclamadoCentavos: 129900 });
    expect(r.deteccion?.anomalias.some(a => a.movimientos.includes(3))).toBe(false);
  });
  it('B: comercio y monto exigen intersección y no reclaman el otro comercio', () => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2), fila(3, { comercio: 'Farmacia Sur', comercioNormalizado: 'FARMACIA SUR' })], senal: { comercio: 'Tienda Centro', montoCentavos: 129900 } }, HOY);
    expect(r.deteccion).toMatchObject({ senalados: [2], montoReclamadoCentavos: 129900 });
  });
  it('B sin intersección: pregunta en vez de unir coincidencias parciales', () => {
    const r = detectarAnomalias({ movimientos: [fila(1)], senal: { comercio: 'Farmacia Sur', montoCentavos: 129900 } }, HOY);
    expect(r).toMatchObject({ deteccion: null, error: { codigo: 'COBRO_NO_ENCONTRADO', movimientos: [fila(1)] } });
  });
  it('C: tres mensualidades señaladas por comercio son ambiguas y no se suman', () => {
    const r = detectarAnomalias({ movimientos: ['2026-10-05', '2026-11-05', '2026-12-05'].map((fecha, n) => fila(n, { fecha, comercio: 'STREAM X', comercioNormalizado: 'STREAM X', montoCentavos: 19900 })), senal: { comercio: 'STREAM X' } }, HOY);
    expect(r).toMatchObject({ deteccion: null, error: { codigo: 'COBRO_AMBIGUO', movimientos: expect.any(Array) } });
    expect(r.error?.movimientos).toHaveLength(3);
  });
  it('D: detectar dos cafés no autoriza reclamarlos sin señal de la persona', () => {
    const r = detectarAnomalias({ movimientos: [fila(1, { montoCentavos: 4500 }), fila(2, { montoCentavos: 4500 }), fila(3, { montoCentavos: 50000 })] }, HOY);
    expect(r.deteccion).toMatchObject({ senalados: [], montoReclamadoCentavos: 0 });
    expect(r.deteccion?.anomalias[0]?.tipo).toBe('duplicado');
  });
  it.each([false, true])('E: abono compensatorio evita reclamo automático, señal %s', conSenal => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2, { montoCentavos: -129900 }), fila(3, { fecha: '2026-12-03' })], ...(conSenal ? { senal: { comercio: 'Tienda Centro' } } : {}) }, HOY);
    expect(r.error).toBeNull();
    expect(r.deteccion).toMatchObject({ senalados: [], montoReclamadoCentavos: 0 });
    expect(r.deteccion?.anomalias[0]?.texto).toContain('abono');
  });
  it('F: fechas distintas advierten posible preautorización y cargo', () => {
    const r = detectarAnomalias({ movimientos: [fila(1, { fecha: '2026-12-01' }), fila(2, { fecha: '2026-12-03' })] }, HOY);
    expect(r.deteccion?.anomalias[0]).toMatchObject({ confianza: 'media', texto: expect.stringContaining('preautorización') });
  });
  it.each([4, 6, 7, 20, 40])('%i copias forman un solo conjunto y conservan la detección', cantidad => {
    const r = detectarAnomalias({ movimientos: Array.from({ length: cantidad }, (_, n) => fila(n)) }, HOY);
    expect(r.error).toBeNull();
    expect(r.deteccion?.anomalias).toHaveLength(1);
    expect(r.deteccion?.anomalias[0]?.movimientos).toHaveLength(cantidad);
    expect(Anomalia.safeParse(r.deteccion?.anomalias[0]).success).toBe(true);
    expect(r.deteccion?.senalados).toEqual([]);
  });
  it('siete copias señaladas conservan candidatos y preguntan por las cinco reclamables', () => {
    const r = detectarAnomalias({ movimientos: Array.from({ length: 7 }, (_, n) => fila(n)), senal: { comercio: 'Tienda Centro' } }, HOY);
    expect(r.error).toBeNull();
    expect(r.deteccion).toMatchObject({ senalados: [], montoReclamadoCentavos: 0, requiereSeleccion: true });
    expect(r.deteccion?.anomalias.length).toBeLessThanOrEqual(5);
  });
  it('dos grupos de duplicados del mismo comercio requieren elegir cuál', () => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2), fila(3, { montoCentavos: 50000 }), fila(4, { montoCentavos: 50000 })], senal: { comercio: 'Tienda Centro' } }, HOY);
    expect(r.error?.codigo).toBe('COBRO_AMBIGUO');
  });
  it('la persona puede elegir explícitamente un cargo de una recurrencia', () => {
    const r = detectarAnomalias({ movimientos: [fila(1, { fecha: '2026-11-02' }), fila(2)], senalados: [2] }, HOY);
    expect(r.deteccion).toMatchObject({ senalados: [2], montoReclamadoCentavos: 129900 });
  });
  it('un abono de otro comercio o moneda no suprime el duplicado señalado', () => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2), fila(3, { montoCentavos: -129900, moneda: 'CLP' }), fila(4, { montoCentavos: -129900, comercioNormalizado: 'OTRA TIENDA' })], senal: { comercio: 'Tienda Centro' } }, HOY);
    expect(r.deteccion?.senalados).toEqual([2]);
  });
  it('un importe igual en dos comercios, sin nombre, pide elegir y no suma ambos', () => {
    const r = detectarAnomalias({ movimientos: [fila(1), fila(2, { comercio: 'Tienda Norte', comercioNormalizado: 'TIENDA NORTE' })], senal: { montoCentavos: 129900 } }, HOY);
    expect(r.error?.codigo).toBe('COBRO_AMBIGUO');
  });
  it('las mensualidades forman un solo conjunto sin reclamar ninguna por defecto', () => {
    const r = detectarAnomalias({ movimientos: ['2026-10-05', '2026-11-05', '2026-12-05'].map((fecha, n) => fila(n, { fecha })) }, HOY);
    expect(r.deteccion?.anomalias).toMatchObject([{ tipo: 'recurrente', movimientos: [0, 1, 2] }]);
    expect(r.deteccion?.senalados).toEqual([]);
  });
  it('una cadena de intervalos cortos no ensancha la ventana de tres días', () => {
    const r = detectarAnomalias({ movimientos: ['2026-12-01', '2026-12-04', '2026-12-07'].map((fecha, n) => fila(n, { fecha })), senal: { comercio: 'Tienda Centro' } }, HOY);
    expect(r.deteccion?.anomalias.find(a => a.tipo === 'duplicado')?.movimientos).toEqual([0, 1]);
    expect(r.deteccion?.senalados).toEqual([1]);
  });
});

describe('privacidad y respaldo, bordes de la revisión', () => {
  it.each(['/', '_', '*', ',', '–', '—', ':', '|', '+', ' letras '])('rechaza números completos separados con %s dentro de texto libre', separador => {
    const secreto = ['4111', '1111', '1111', '1111'].join(separador);
    for (const campo of ['comercio', 'comercioNormalizado']) {
      const r = detectarAnomalias({ movimientos: [fila(1, { [campo]: `Pago ${secreto}` })] }, HOY);
      expect(r.error?.codigo).toBe('DATO_SENSIBLE');
      expect(JSON.stringify(r)).not.toContain(secreto);
    }
  });
  it('la señal libre también rechaza tarjetas con barras', () => {
    const r = detectarAnomalias({ movimientos: [fila(1)], senal: { comercio: 'Pago 4111/1111/1111/1111' } }, HOY);
    expect(r.error?.seRecupera).toBe(true);
    expect(r.deteccion).toBeNull();
  });
  it('fila con últimos cuatro inválidos señala el campo correcto', () => {
    expect(detectarAnomalias({ movimientos: [fila(1, { ultimosCuatro: '12345' })] }, HOY).error).toMatchObject({ codigo: 'DATO_SENSIBLE', campo: 'ultimosCuatro' });
  });
  it.each([[0, 'sin_datos'], [1, 'sin_datos'], [29, 'sin_datos'], [30, 'sin_datos'], [31, 'sin_respaldo']] as const)('respaldo sin entregar a %i días: %s', (dias, estadoRespaldo) => {
    const fechaReclamo = new Date(Date.parse(`${HOY}T00:00:00Z`) - dias * 86400000).toISOString().slice(0, 10);
    const r = calcularPlazosCobro({ pais: 'CL', via: 'banco', fechaOperacion: '2026-10-01', fechaAviso: '2026-10-02', fechaReclamo }, HOY, { paisesHabilitados: ['CL'] });
    expect(r.error).toBeNull();
    expect(r.resultado?.estadoRespaldo).toBe(estadoRespaldo);
  });
  it.each(['compra', 'avance', 'giro'] as const)('sobre umbral mantiene fecha condicional de la parte bajo el umbral: %s', tipoOperacion => {
    const r = calcularPlazosCobro({ pais: 'CL', via: 'banco', fechaOperacion: '2026-11-01', fechaAviso: '2026-11-02', fechaReclamo: '2026-11-03', baseRestitucion: 'reclamo', tipoOperacion, superaUmbral: true }, HOY, { paisesHabilitados: ['CL'] });
    expect(r.resultado?.plazos.find(p => p.plazo === 'restitucion')).toMatchObject({ vence: tipoOperacion === 'compra' ? '2026-11-17' : '2026-11-24', certeza: 'estimada', texto: expect.stringContaining('excedente') });
    expect(r.resultado?.pasos.join(' ')).toContain('CMF o el SERNAC');
  });
});
