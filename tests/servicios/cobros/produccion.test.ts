// Regresiones de la falla intermitente en producción (casos _8f4LKD9b8ekolHKD5DbB y 9WluW7_SNHZ0NXt-lPaev):
// el lector terminaba «ok» y la corrida cerraba en CAPTURA_SIN_MOVIMIENTOS sin decir por qué. Aquí el lector es el
// REAL (crearLectorMovimientos) y lo que cambia es la respuesta del modelo, escrita a mano como la daría la IA real
// para demo/mx/estado-cuenta-banco-demo.png. Cada caso termina en movimientos leídos o en un error con su motivo
// registrado, nunca en un «sin movimientos» silencioso.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Caso, ErrorAgente, ErrorReclamo } from '@/contracts';
import { crearLectorMovimientos, fechaSinAnioConocido, monedaDeFila, montoDeTexto, formaFecha, leerFechaModelo } from '@/agents/lectorMovimientos';
import { readFileSync } from 'node:fs';
import { textoPlazoSinAnio } from '@/services/tipos/cobro/plazos';
import { bloqueFilas, cartaCobro } from '@/services/tipos/cobro/carta';
import { PROMPT_CLASIFICADOR } from '@/services/entradas/clasificador';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import type { CambiosCorrida, ContextoTipo, EventoProgreso } from '@/services/tipos';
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
    legible: true, anioVisible: true, fechaCorte: '2026-12-09', ...extra,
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

type Opciones = { restante?: number; signal?: AbortSignal; caso?: Caso; emitir?: (e: EventoProgreso) => void };
async function correr(modelo: ReturnType<typeof modeloQue>, opciones: Opciones = {}) {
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
    hoy: HOY, signal: new AbortController().signal, emitir: async e => { opciones.emitir?.(e); }, agentes, modulo: moduloCobro,
    insumos: { imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null, plazosGuardados: null, transcripcionRecuperada: () => null },
    descartarAudio: async () => {}, seguir: () => {}, restante: () => opciones.restante ?? 90_000,
    guardarParcial: cambios => { Object.assign(parcial, structuredClone(cambios)); },
    llamar: (_e, _t, f) => f(agentes),
  };
  let cambios: CambiosCorrida | null = null;
  const error = await moduloCobro.procesar(opciones.caso ?? casoCobro(), ctx).then(r => { cambios = r.cambios; return null; }, (e: unknown) => e);
  return { error, parcial, cambios: cambios as CambiosCorrida | null, llamadas: modelo.doGenerateCalls.length };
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

  it.each([[null], [undefined], [''], ['$'], ['pesos'], ['M.N.']])('moneda ausente o ambigua %j en un estado de cuenta de México: se completa MXN, sin reintento', async moneda => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, moneda }))));
    expect(r.llamadas).toBe(1);
    leyoLasSeis(r);
    expect(registro()).toContain('monedaCompletada=6');
  });

  it.each([['CLP'], ['USD'], ['usd']])('moneda extranjera explícita %j: se conserva y nunca entra al reclamo como pesos', async moneda => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, moneda })), salida(f => ({ ...f, moneda }))));
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(r.parcial.cobro).toBeUndefined();
    expect(registro()).toContain(moneda === 'CLP' ? 'rama=otra moneda' : 'monedaExtranjera=6');
  });

  it.each(['CLP 1,299', '1299 CLP', 'CLP 1299.00', '1.299 CLP'])('CLP escrito en el monto %j, sin campo moneda: nunca se reclama como MXN (revisión de f4a2245)', async monto => {
    const turno = salida(f => ({ ...f, tipo: 'cargo', monto, moneda: undefined }));
    const r = await correr(modeloEnOrden(turno, turno));
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(r.parcial.cobro).toBeUndefined();
    expect(registro()).toContain('rama=otra moneda');
  });

  it.each([
    [null, 'CLP 1,299', 'CLP'], ['MXN', 'CLP 1,299', 'CLP'], ['CLP', '$1,299.00', 'CLP'], ['MXN', 'USD 10', null],
    ['CLP', 'USD 10', null], [null, '$1,299.00', 'MXN'], ['$', '1299 M.N.', 'MXN'], ['MXN', 'MXN 1,299', 'MXN'], [null, 1299, 'MXN'],
  ] as const)('moneda %j con monto %j → %j: gana la extranjera; MXN solo sin evidencia', (moneda, monto, esperada) => {
    expect(monedaDeFila(moneda, 'MX', monto)).toBe(esperada);
  });

  it('una fila en dólares en un estado de cuenta en pesos: queda fuera; las filas en MXN se leen', async () => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, moneda: f.comercio === 'CINE DEMO' ? 'USD' : 'MXN' }))));
    expect(codigo(r.error)).toBe('COBRO_NO_ENCONTRADO');
    expect(r.parcial.cobro?.movimientos.map(m => m.comercio)).not.toContain('CINE DEMO');
    expect(r.parcial.cobro?.movimientos).toHaveLength(5);
    expect(r.parcial.cobro?.movimientos.every(m => m.moneda === 'MXN')).toBe(true);
  });

  it('documento mixto: el tipo de cada fila fija el signo; un abono sigue siendo abono', async () => {
    const r = await correr(modeloEnOrden({ objeto: { legible: true, anioVisible: true, fechaCorte: '2026-12-09', movimientos: [
      { n: 1, fecha: '2026-12-02', comercio: 'TIENDA CENTRO', tipo: 'cargo', monto: -1299, moneda: 'MXN' },
      { n: 2, fecha: '2026-12-03', comercio: 'PAGO RECIBIDO', tipo: 'abono', monto: -50, moneda: 'MXN' },
      { n: 3, fecha: '2026-12-04', comercio: 'CINE DEMO', tipo: 'cargo', monto: 100, moneda: 'MXN' },
      { n: 4, fecha: '2026-12-05', comercio: 'DEVOLUCION', tipo: 'abono', monto: 30, moneda: 'MXN' },
    ] } }));
    expect(r.llamadas).toBe(1);
    expect(r.parcial.cobro?.movimientos.map(m => [m.comercio, m.monto])).toEqual([['TIENDA CENTRO', 1299], ['CINE DEMO', 100]]);
    expect(registro()).toContain('signoCorregido=2');
  });

  it('todas las compras en negativo con su tipo: se leen en el primer intento', async () => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, tipo: 'cargo', monto: -Number(f.monto) }))));
    expect(r.llamadas).toBe(1);
    leyoLasSeis(r);
  });

  it('privacidad: el filtro de tarjeta ve los textos completos antes del recorte (reproducción de la revisión de #99)', async () => {
    // 422222 + 2222222 = 4222222222222, 13 dígitos válidos por Luhn, partidos entre los dos campos de la fila.
    const r = await correr(modeloEnOrden(salida(f => (f.comercio === 'TIENDA CENTRO'
      ? { ...f, comercio: 'SHOP 422222', comercioNormalizado: `${'A'.repeat(81)}2222222` } : f))));
    const texto = JSON.stringify(r.parcial);
    expect(texto).not.toContain('422222');
    expect(texto).not.toContain('2222222');
    expect(r.parcial.cobro?.movimientos.filter(m => m.comercio.startsWith('SHOP'))).toEqual(
      expect.arrayContaining([expect.objectContaining({ comercio: 'SHOP ••••••' })]));
  });

  it('privacidad: una fila descartada no se lleva la evidencia de la tarjeta partida con su vecina', async () => {
    // La fila 1 (sin fecha válida, se descarta) trae 422222; la fila 2, que sí se lee, trae 2222222: juntas, 13 dígitos Luhn.
    const r = await correr(modeloEnOrden(salida((f) => (f.comercio === 'SUPER DEL VALLE'
      ? { ...f, comercio: 'REF 422222', comercioNormalizado: 'REF 422222', fecha: 'sin fecha' }
      : f.comercio === 'GASOLINERA RUTA CINCO' ? { ...f, comercio: 'X 2222222', comercioNormalizado: 'X 2222222' } : f))));
    const texto = JSON.stringify(r.parcial);
    expect(texto).not.toContain('2222222');
    expect(r.parcial.cobro?.movimientos[0]?.comercio).toBe('X •••••••');
    expect(r.parcial.cobro?.movimientos).toHaveLength(5);
  });

  it('sin año escrito en el documento: no se afirma un año; corte nulo y plazo como estimación', async () => {
    const r = await correr(modeloEnOrden(salida(f => ({ ...f, fecha: f.fecha.replace('2026', '2025') }), { anioVisible: false })));
    expect(codigo(r.error)).toBe('COBRO_NO_ENCONTRADO');
    const cobro = r.parcial.cobro!;
    expect(cobro.anioSupuesto).toBe(true);
    expect(cobro.fechaCorte).toBeUndefined();
    // El año del modelo no cuenta: día y mes se conservan y el año es el más reciente que no pasa de hoy.
    expect(cobro.movimientos.map(m => m.fecha)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-02', '2026-12-04', '2026-12-06']);
    expect(registro()).toContain('anioSupuesto=6');
    const carta = bloqueFilas({ ...cobro, senalados: [4], via: 'banco' });
    expect(carta).toContain('2 de diciembre, $1,299.00');
    expect(carta).not.toMatch(/\d{4}/);
    expect(carta).not.toContain('Fecha de corte');
  });

  it.each([
    ['2026-01-15', 'Según nuestra estimación, este plazo pudo terminar el 15 de abril. Confírmalo con tu banco al presentar tu solicitud.'],
    ['2026-12-01', 'Si el cargo es de este año, el plazo de 90 días termina el 1 de marzo (estimación).'],
  ])('sin año escrito, cargo del %s: carta, PDF, tablero y pantalla dan la estimación sin afirmar dentro ni fuera', async (fecha, esperado) => {
    const turno: Turno = { objeto: { legible: true, anioVisible: false, fechaCorte: null, movimientos: [
      { n: 1, fecha, comercio: 'TIENDA CENTRO', tipo: 'cargo', monto: 1299, moneda: 'MXN' },
    ] } };
    const pasos: string[] = [];
    const r = await correr(modeloEnOrden(turno), {
      caso: { ...casoCobro(), respuestas: { senalados: [1], reconoceComercio: 'no' } },
      emitir: e => { if (e.tipo === 'agente.resultado') pasos.push(e.texto); },
    });
    expect(r.error).toBeNull();
    const cambios = r.cambios!;
    const cobro = cambios.cobro!;
    expect(cobro).toMatchObject({ anioSupuesto: true, via: 'banco', senalados: [1] });
    const caso = { ...casoCobro(), ...cambios };
    const pdf = JSON.stringify(moduloCobro.documento(caso, cambios.carta!));
    // La pantalla (PlazoBanco) muestra el mismo texto: lo arma con textoPlazoSinAnio a partir del mismo vencimiento.
    const pantalla = textoPlazoSinAnio(cobro.limite!, HOY);
    const componente = readFileSync('src/components/cobros/PlazoBanco.tsx', 'utf8');
    expect(componente).toContain('textoPlazoSinAnio(vence, hoy)');
    expect(componente).not.toMatch(/estás dentro del plazo/);
    for (const texto of [cambios.carta!.bloqueLey!, pdf, pantalla, pasos.join(' | ')]) {
      expect(texto).toContain(esperado);
      expect(texto).not.toMatch(/dentro de los noventa días|estás dentro del plazo|fuera de plazo/);
    }
    expect(moduloCobro.validarCarta(caso, HOY)).toEqual([]);
    // Con el año visible, la carta conserva la afirmación de siempre.
    const conAnio = cartaCobro({ ...caso, cobro: { ...cobro, anioSupuesto: undefined } }, { hoy: HOY, version: 1, nombre: 'Persona Demo' });
    expect(conAnio.bloqueLey).toContain('presento esta solicitud de aclaración dentro de los noventa días naturales');
  });

  it.each([['2026-12-31', '2025-12-31'], ['2026-01-15', '2026-01-15'], ['2024-02-29', '2024-02-29']])('fecha sin año conocido %s → %s', (fecha, esperada) => {
    expect(fechaSinAnioConocido(fecha, HOY)).toBe(esperada);
  });

  it('el reintento se anuncia como otra lectura, no como el mismo paso repetido', async () => {
    const pasos: string[] = [];
    const lector = crearLectorMovimientos(modeloEnOrden(negativos, salida()));
    const { c } = contexto({ hoy: HOY });
    const conEventos = { ...c, emitir: async (e: { texto?: string }) => { pasos.push(e.texto ?? ''); } } as typeof c;
    await lector({ imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, pais: 'MX' }, conEventos);
    await lector({ imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, pais: 'MX', intento: 2 }, conEventos);
    expect(pasos).toEqual(['Leyendo las fechas, los comercios y los montos', 'Leyendo otra vez las fechas, los comercios y los montos']);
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

  it('el lector no fija temperatura y pide el signo por tipo, la moneda del documento y el año solo con evidencia', async () => {
    const modelo = modeloEnOrden(salida());
    await correr(modelo);
    const llamada = modelo.doGenerateCalls[0]!;
    expect(llamada.temperature).toBeUndefined();
    const texto = textoDe(llamada);
    expect(texto).toContain('Signo: un cargo va en POSITIVO');
    expect(texto).toContain('Si solo muestra el signo $, escribe MXN');
    expect(texto).toContain('escribe ese código; no la conviertas');
    expect(texto).toContain('toma el de la fecha de corte o el del encabezado del documento');
    expect(texto).toContain('anioVisible es true solo si el año está escrito en el documento');
    expect(texto).not.toContain('después de hoy');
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

// Producción, caso KkXnPGTU7NmLJ1pssMlHx (estado de cuenta sin año): «salida ajustada · filasModelo=6 · descartadas=6 ·
// montosTexto=0 · monedaCompletada=0 · monedaExtranjera=0 · anioSupuesto=0» y luego «rama=sin filas» en los dos intentos.
// La moneda y el monto pasaban; las seis filas morían en la fecha: sin año visible, el modelo no escribe AAAA-MM-DD.
describe('cobro sin año: la fecha del modelo se normaliza, nunca deja las filas en cero', () => {
  const NOMBRES: Record<number, [string, string]> = { 11: ['NOV', 'noviembre'], 12: ['DIC', 'diciembre'] };
  const dd = (n: number) => String(n).padStart(2, '0');
  const FORMATOS: [string, (a: string, m: number, d: number) => string][] = [
    ['AAAA-MM-DD', (a, m, d) => `${a}-${dd(m)}-${dd(d)}`],
    ['AAAA/MM/DD', (a, m, d) => `${a}/${dd(m)}/${dd(d)}`],
    ['DD/MM/AAAA', (a, m, d) => `${dd(d)}/${dd(m)}/${a}`],
    ['DD-MM-AAAA', (a, m, d) => `${dd(d)}-${dd(m)}-${a}`],
    ['DD/MM', (_a, m, d) => `${d}/${m}`],
    ['DD-MM', (_a, m, d) => `${dd(d)}-${dd(m)}`],
    ['--MM-DD', (_a, m, d) => `--${dd(m)}-${dd(d)}`],
    ['XXXX-MM-DD', (_a, m, d) => `XXXX-${dd(m)}-${dd(d)}`],
    ['0000-MM-DD', (_a, m, d) => `0000-${dd(m)}-${dd(d)}`],
    ['-MM-DD (año vacío)', (_a, m, d) => `-${dd(m)}-${dd(d)}`],
    ['DD MMM', (_a, m, d) => `${d} ${NOMBRES[m]![0]}`],
    ['DD mmm.', (_a, m, d) => `${dd(d)} ${NOMBRES[m]![0].toLowerCase()}.`],
    ['DD de MMMM', (_a, m, d) => `${d} de ${NOMBRES[m]![1]}`],
  ];
  const conFormato = (formato: (a: string, m: number, d: number) => string, extra: Record<string, unknown> = {}) =>
    salida(f => ({ ...f, tipo: 'cargo', fecha: formato(f.fecha.slice(0, 4), Number(f.fecha.slice(5, 7)), Number(f.fecha.slice(8))) }),
      { anioVisible: false, fechaCorte: null, ...extra });
  const ELEGIDO = { ...casoCobro(), respuestas: { senalados: [4], reconoceComercio: 'no' as const } };

  it.each(FORMATOS)('formato %s sin año visible: seis filas, anioSupuesto y el repetido de TIENDA CENTRO llega a listo_para_aprobar', async (_nombre, formato) => {
    const r = await correr(modeloEnOrden(conFormato(formato)), { caso: ELEGIDO });
    expect(r.error).toBeNull();
    expect(r.llamadas).toBe(1);
    const cobro = r.cambios!.cobro!;
    expect(cobro.anioSupuesto).toBe(true);
    expect(cobro.fechaCorte).toBeUndefined();
    expect(cobro.movimientos.map(m => m.fecha)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-02', '2026-12-04', '2026-12-06']);
    expect(cobro.senalados).toEqual([4]);
    expect(cobro.movimientos.find(m => m.n === 4)).toMatchObject({ comercio: 'TIENDA CENTRO', monto: 1299, moneda: 'MXN' });
    expect(cobro.montoReclamado).toBe(1299);
    expect(r.cambios!.carta).toBeTruthy();
  });

  it('regresión de producción: «--MM-DD» y «XXXX-MM-DD» con anioVisible false ya no terminan en rama=sin filas', async () => {
    for (const formato of FORMATOS.filter(([n]) => n === '--MM-DD' || n === 'XXXX-MM-DD').map(([, f]) => f)) {
      const r = await correr(modeloEnOrden(conFormato(formato)));
      expect(codigo(r.error)).toBe('COBRO_NO_ENCONTRADO');
      expect(r.parcial.cobro?.movimientos).toHaveLength(6);
      expect(registro()).not.toContain('rama=sin filas');
      expect(registro()).toContain('fechaNormalizada=6');
      expect(registro()).toContain('descartadaFecha=0');
    }
  });

  it('con el año escrito y anioVisible true, el año se usa y no hay estimación', async () => {
    const r = await correr(modeloEnOrden(conFormato(FORMATOS.find(([n]) => n === 'DD/MM/AAAA')![1], { anioVisible: true, fechaCorte: '09/12/2026' })), { caso: ELEGIDO });
    expect(r.error).toBeNull();
    expect(r.cambios!.cobro!.anioSupuesto).toBeUndefined();
    expect(r.cambios!.cobro!.movimientos.map(m => m.fecha)[0]).toBe('2026-11-30');
  });

  it('México va día/mes: 02/12 es 2 de diciembre, nunca 12 de febrero', () => {
    expect(leerFechaModelo('02/12')).toEqual({ anio: null, mes: 12, dia: 2 });
    expect(leerFechaModelo('02/12/2026')).toEqual({ anio: 2026, mes: 12, dia: 2 });
    expect(leerFechaModelo('2 de dic. de 2026')).toEqual({ anio: 2026, mes: 12, dia: 2 });
    expect(leerFechaModelo('0000-12-02')).toEqual({ anio: null, mes: 12, dia: 2 });
    expect(leerFechaModelo('31/11')).toBe('fecha');
    expect(leerFechaModelo('31/02')).toBe('fecha');
    expect(leerFechaModelo('00/12')).toBe('fecha');
    expect(leerFechaModelo('13/13')).toBe('fecha');
    expect(leerFechaModelo('29/02')).toEqual({ anio: null, mes: 2, dia: 29 });
  });

  // Revisión de 27d68d1: cada fila se lee sola, con el orden que dice su propio formato, y el año se decide por fila.
  const filas = (fechas: string[], anioVisible: boolean): Turno => ({ objeto: { legible: true, anioVisible, fechaCorte: null,
    movimientos: fechas.map((fecha, i) => ({ n: i + 1, fecha, comercio: `COMERCIO ${'ABCDEF'[i]}`, tipo: 'cargo', monto: 100 + i, moneda: 'MXN' })) } });
  const fechasLeidas = async (fechas: string[], anioVisible = false) => {
    const r = await correr(modeloEnOrden(filas(fechas, anioVisible), filas(fechas, anioVisible)));
    return { r, fechas: r.parcial.cobro?.movimientos.map(m => m.fecha) ?? [], anioSupuesto: r.parcial.cobro?.anioSupuesto };
  };

  it('--13-02 tiene mes 13: se descarta con su motivo, nunca se lee como 13 de febrero', async () => {
    const r = await correr(modeloEnOrden(filas(['--13-02'], false), filas(['--13-02'], false)),
      { caso: { ...casoCobro(), respuestas: { senalados: [1], reconoceComercio: 'no' } } });
    expect(codigo(r.error)).toBe('CAPTURA_SIN_MOVIMIENTOS');
    expect(r.cambios).toBeNull();
    expect(registro()).toContain('descartadaFecha=1');
  });

  it('mezcla [--12-02, 30-11]: 2 de diciembre y 30 de noviembre; una fila no cambia el orden de otra', async () => {
    expect((await fechasLeidas(['--12-02', '30-11'])).fechas).toEqual(['2026-12-02', '2026-11-30']);
  });

  it('mezcla [--11-30, 30-11]: las dos fechas inequívocas se leen', async () => {
    expect((await fechasLeidas(['--11-30', '30-11'])).fechas).toEqual(['2026-11-30', '2026-11-30']);
  });

  it('con barra o guion sin año al frente es día/mes: 11-30 (mes 30) se descarta y 01-12 es 1 de diciembre', async () => {
    const { fechas } = await fechasLeidas(['11-30', '01-12', '02/12']);
    expect(fechas).toEqual(['2026-12-01', '2026-12-02']);
    expect(registro()).toContain('descartadaFecha=1');
    expect(registro()).toContain('formasFecha=99-99');
  });

  it('[2020-01-15, --12-02] con anioVisible: la fila con año lo conserva; solo la otra lo completa y la lectura es supuesta', async () => {
    const { fechas, anioSupuesto } = await fechasLeidas(['2020-01-15', '--12-02'], true);
    expect(fechas).toEqual(['2020-01-15', '2026-12-02']);
    expect(anioSupuesto).toBe(true);
  });

  it.each([['2101-12-02'], ['1899-01-15'], ['02/12/2101'], ['15 de enero de 1899']])('año escrito fuera de rango %s: la fila se descarta con su motivo, nunca pasa a 2026', async fecha => {
    const r = await correr(modeloEnOrden(filas([fecha, '2026-12-01'], true), filas([fecha, '2026-12-01'], true)));
    expect(r.parcial.cobro?.movimientos.map(m => m.fecha)).toEqual(['2026-12-01']);
    expect(r.parcial.cobro?.anioSupuesto).toBeUndefined();
    expect(registro()).toContain('descartadaAnioFueraDeRango=1');
    expect(leerFechaModelo(fecha)).toBe('anio_fuera_de_rango');
  });

  it('una fecha ilegible deja su motivo y su forma en el registro, nunca su valor', async () => {
    const turno = salida(f => ({ ...f, fecha: f.comercio === 'CINE DEMO' ? 'ayer por la tarde' : f.fecha }));
    const r = await correr(modeloEnOrden(turno));
    expect(r.parcial.cobro?.movimientos).toHaveLength(5);
    expect(registro()).toContain('descartadaFecha=1 · descartadaAnioFueraDeRango=0 · descartadaMonto=0 · descartadaComercio=0 · formasFecha=aaaa aaa aa aaaaa');
    expect(registro()).not.toContain('ayer');
    expect(formaFecha('x'.repeat(40))).toBe('otro');
  });

  it('el prompt pide --MM-DD cuando no hay año y no inventarlo', async () => {
    const modelo = modeloEnOrden(salida());
    await correr(modelo);
    const texto = textoDe(modelo.doGenerateCalls[0]!);
    expect(texto).toContain('si no, --MM-DD');
    expect(texto).toContain('No inventes el año');
  });
});
