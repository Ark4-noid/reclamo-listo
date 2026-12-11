// Regresiones de la falla intermitente en producción (casos _8f4LKD9b8ekolHKD5DbB y 9WluW7_SNHZ0NXt-lPaev):
// el lector terminaba «ok» y la corrida cerraba en CAPTURA_SIN_MOVIMIENTOS sin decir por qué. Aquí el lector es el
// REAL (crearLectorMovimientos) y lo que cambia es la respuesta del modelo, escrita a mano como la daría la IA real
// para demo/mx/estado-cuenta-banco-demo.png. Cada caso termina en movimientos leídos o en un error con su motivo
// registrado, nunca en un «sin movimientos» silencioso.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Caso, ErrorAgente, ErrorReclamo } from '@/contracts';
import { crearLectorMovimientos, montoDeTexto } from '@/agents/lectorMovimientos';
import { PROMPT_CLASIFICADOR } from '@/services/entradas/clasificador';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import type { CambiosCorrida, ContextoTipo } from '@/services/tipos';
import { moduloCobro } from '@/services/tipos/cobro';
import { contexto, modeloEnOrden, modeloQue, textoDe, type Turno } from '../../agentes/simulados';

const HOY = '2026-12-11';
type Fila = { fecha: string; comercio: string; monto: number | string; moneda?: string | null };
const DEMO: Fila[] = [
  { fecha: '2026-11-30', comercio: 'SUPER DEL VALLE', monto: 642.5 },
  { fecha: '2026-12-01', comercio: 'GASOLINERA RUTA CINCO', monto: 800 },
  { fecha: '2026-12-02', comercio: 'TIENDA CENTRO', monto: 1299 },
  { fecha: '2026-12-02', comercio: 'TIENDA CENTRO', monto: 1299 },
  { fecha: '2026-12-04', comercio: 'CINE DEMO', monto: 149 },
  { fecha: '2026-12-06', comercio: 'FARMACIA SUR', monto: 215.9 },
];
/** Lo que devuelve el modelo, con la forma que le pedimos. `cambio` altera cada fila. */
function salida(cambio: (f: Fila) => Record<string, unknown> = f => f, extra: Record<string, unknown> = {}): Turno {
  return { objeto: {
    legible: true, fechaCorte: '2026-12-09', ...extra,
    movimientos: DEMO.map((f, i) => ({ n: i + 1, comercioNormalizado: f.comercio, moneda: 'MXN', ...cambio(f) })),
  } };
}
const negativos = salida(f => ({ ...f, monto: -Number(f.monto) }));
const ilegible: Turno = { objeto: { legible: false, movimientos: [], fechaCorte: null } };

function casoCobro(): Caso {
  return casoEjemplo({
    id: 'caso_cobro_produccion01', tipo: 'cobro', estado: 'procesando', relatoEscrito: 'Me cobraron dos veces en Tienda Centro.',
    relato: null, boleta: null, hechos: null, derecho: null, normas: [], canal: null, carta: null, revision: null,
    escalamiento: null, cobro: null,
  });
}

let avisos: string[] = [];
afterEach(() => { vi.restoreAllMocks(); });

async function correr(modelo: ReturnType<typeof modeloQue>, opciones: { restante?: number; signal?: AbortSignal } = {}) {
  avisos = [];
  vi.spyOn(console, 'warn').mockImplementation((...a: unknown[]) => { avisos.push(a.map(String).join(' ')); });
  const lector = crearLectorMovimientos(modelo);
  const { c } = contexto({ hoy: HOY, ...(opciones.signal ? { signal: opciones.signal } : {}) });
  const agentes = {
    lectorMovimientos: (e: Parameters<typeof lector>[0]) => lector(e, c),
    detective: async () => { throw new Error('sin red'); },
  } as unknown as ContextoTipo['agentes'];
  const parcial: CambiosCorrida = {};
  const ctx: ContextoTipo = {
    hoy: HOY, signal: new AbortController().signal, emitir: async () => {}, agentes, modulo: moduloCobro,
    insumos: { imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null, plazosGuardados: null, transcripcionRecuperada: () => null },
    descartarAudio: async () => {}, seguir: () => {}, restante: () => opciones.restante ?? 90_000,
    guardarParcial: cambios => { Object.assign(parcial, structuredClone(cambios)); },
    llamar: (_e, _t, f) => f(agentes),
  };
  const error = await moduloCobro.procesar(casoCobro(), ctx).then(() => null, (e: unknown) => e);
  return { error, parcial, llamadas: modelo.doGenerateCalls.length };
}
const codigo = (e: unknown) => (e instanceof ErrorReclamo || e instanceof ErrorAgente ? e.codigo : String(e));
/** «Revísalo tú» con las seis filas: la lectura se recuperó y la persona elige el cobro. */
function leyoLasSeis(r: Awaited<ReturnType<typeof correr>>) {
  expect(codigo(r.error)).toBe('COBRO_NO_ENCONTRADO');
  expect(r.parcial.cobro?.movimientos).toHaveLength(6);
  expect(r.parcial.cobro?.movimientos.every(m => m.monto > 0 && m.moneda === 'MXN')).toBe(true);
}
const registro = () => avisos.join('\n');

describe('cobro en producción: una lectura sin cargos nunca es un «sin movimientos» silencioso', () => {
  it('montos negativos en un intento: reintenta una vez y lee las seis filas', async () => {
    const r = await correr(modeloEnOrden(negativos, salida()));
    expect(r.llamadas).toBe(2);
    leyoLasSeis(r);
    expect(registro()).toContain('intento=1 · reintento · rama=montos negativos · legible=true · filasLector=6 · filasSaneadas=6 · positivas=0 · negativas=6');
    expect(registro()).toContain('intento=2 · recuperada');
  });

  it('montos negativos en los dos intentos: error con la rama registrada', async () => {
    const r = await correr(modeloEnOrden(negativos, negativos));
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(registro()).toContain('intento=2 · rama=montos negativos');
  });

  it.each([['CLP'], [null], [undefined], ['$'], ['pesos']])('moneda %j en un estado de cuenta de México: las filas quedan en MXN, sin reintento', async moneda => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, moneda }))));
    expect(r.llamadas).toBe(1);
    leyoLasSeis(r);
    expect(registro()).toContain('monedaCorregida=6');
  });

  it('ilegible en los dos intentos: error con la rama registrada', async () => {
    const r = await correr(modeloEnOrden(ilegible, ilegible));
    expect(r.llamadas).toBe(2);
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(registro()).toContain('intento=1 · reintento · rama=ilegible · legible=false · filasLector=0');
    expect(registro()).toContain('intento=2 · rama=ilegible');
  });

  it('ilegible y luego legible: se recupera', async () => {
    leyoLasSeis(await correr(modeloEnOrden(ilegible, salida())));
  });

  it('sin tiempo para el reintento: no llama otra vez y lo registra', async () => {
    const r = await correr(modeloEnOrden(negativos), { restante: 65_000 });
    expect(r.llamadas).toBe(1);
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(registro()).toContain('intento=1 · sin tiempo para reintentar · rama=montos negativos');
  });

  it('salida fuera del esquema estricto (montos en texto, n fuera de rango, comercio largo, campo de más): se normaliza', async () => {
    const largo = `TIENDA CENTRO ${'SUCURSAL PONIENTE '.repeat(8)}`;
    const r = await correr(modeloEnOrden(salida(f => ({
      ...f, n: 0, monto: `$${Number(f.monto).toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      comercio: f.comercio === 'CINE DEMO' ? largo : f.comercio, saldo: '12,345.67',
    }), { titular: 'PERSONA DEMO' })));
    expect(r.llamadas).toBe(1);
    leyoLasSeis(r);
    const movimientos = r.parcial.cobro!.movimientos;
    expect(movimientos.map(m => m.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(movimientos.find(m => m.n === 3)?.monto).toBe(1299);
    expect(movimientos.every(m => m.comercio.length <= 80)).toBe(true);
    expect(JSON.stringify(r.parcial)).not.toMatch(/saldo|12,345|PERSONA DEMO/);
    expect(registro()).toContain('salida ajustada · filasModelo=6');
  });

  it('salida demasiado larga (45 filas): se recorta a 40 por código', async () => {
    const filas = Array.from({ length: 45 }, (_, i) => ({ n: i + 1, fecha: '2026-12-0' + (1 + (i % 8)), comercio: `COMERCIO ${String.fromCharCode(65 + (i % 26))}`, monto: 100 + i, moneda: 'MXN' }));
    const r = await correr(modeloEnOrden({ objeto: { legible: true, fechaCorte: '2026-12-09', movimientos: filas } }));
    expect(codigo(r.error)).toBe('COBRO_NO_ENCONTRADO');
    expect(r.parcial.cobro?.movimientos).toHaveLength(40);
    expect(registro()).toContain('recortadas=5');
  });

  it('error del proveedor: ERROR_INTERNO con el motivo registrado, no «sin movimientos»', async () => {
    const secreto = '4152313456789012';
    const r = await correr(modeloEnOrden({ error: Object.assign(new Error(`overloaded ${secreto}`), { statusCode: 529 }) }));
    expect(codigo(r.error)).toBe('ERROR_INTERNO');
    expect(registro()).toMatch(/\[lector movimientos\] falla · motivo=proveedor · \d+ ms/);
    expect(registro()).not.toContain(secreto);
  });

  it('salida que no es JSON: DATOS_INVALIDOS con el motivo registrado', async () => {
    const r = await correr(modeloEnOrden({ texto: 'No puedo leer esta imagen.' }));
    expect(codigo(r.error)).toBe('DATOS_INVALIDOS');
    expect(registro()).toContain('motivo=salida fuera del esquema');
  });

  it('tope de tiempo: se propaga la cancelación con el motivo registrado', async () => {
    const control = new AbortController();
    const motivo = new Error('Tope del lector');
    const modelo = modeloQue(() => { control.abort(motivo); return { error: Object.assign(new Error('aborted'), { name: 'AbortError' }) }; });
    const r = await correr(modelo, { signal: control.signal });
    expect(r.error).toBe(motivo);
    expect(registro()).toContain('motivo=tope de tiempo');
  });

  it('el lector pide temperatura 0, el signo de los cargos, la moneda del país y el año a partir de hoy', async () => {
    const modelo = modeloEnOrden(salida());
    await correr(modelo);
    const llamada = modelo.doGenerateCalls[0]!;
    expect(llamada.temperature).toBe(0);
    const texto = textoDe(llamada);
    expect(texto).toContain('cargo, cobro o comisión va en POSITIVO');
    expect(texto).toContain('el signo $ sin otra indicación es MXN');
    expect(texto).toContain(`después de hoy (${HOY})`);
    expect(texto).toContain('Un aviso de prueba o de demostración no lo cambia');
  });

  it('el clasificador describe el formato de los montos como señal de país de un estado de cuenta', () => {
    expect(PROMPT_CLASIFICADOR).toContain('$1,299.00 (coma de miles y dos decimales)');
    expect(PROMPT_CLASIFICADOR).toContain('respalda MX con paisOrigen documento');
  });

  it.each([
    ['$1,299.00', 1299], ['-642.50', -642.5], ['(215.90)', -215.9], ['1 299,00 MXN', 1299], ['800', 800],
    ['−149.00', -149], ['149.00-', -149], ['abc', null], ['', null],
  ])('monto en texto %j → %j', (texto, esperado) => {
    expect(montoDeTexto(texto)).toBe(esperado);
  });
});
