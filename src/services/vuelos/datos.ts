// Datos de un caso de vuelo (07 §5, R12, R17). Puro y sin dependencias de servidor:
// lo usan el módulo, para declarar qué falta, y la pantalla, para hacer las preguntas.
import { PRECIO_BOLETO_MAXIMO, PRECIO_BOLETO_MINIMO, type CausaVuelo, type Caso, type DuracionRetraso, type EleccionVuelo, type RespuestasDatos, type SituacionVuelo } from '@/contracts';

export type TipoVuelo = SituacionVuelo['tipo'];
export type CampoVuelo = 'fechaVuelo' | 'precioBoleto' | 'minutosRetraso' | 'causa' | 'eleccion';
export type PreguntaVuelo = { campo: CampoVuelo; pregunta: string };

/** Lo que se sabe de la situación, juntando respuestas, lo ya guardado y el relato escrito. */
export type SituacionParcial = {
  tipo: TipoVuelo | null;
  minutosRetraso: number | null;
  /** De dónde salieron los minutos y si son exactos o una cota; null si no se saben. */
  duracionRetraso: DuracionRetraso | null;
  causa: CausaVuelo | null;
  eleccion: EleccionVuelo | null;
  precioBoleto: number | null;
};

export const PREGUNTAS_VUELO: Readonly<Record<CampoVuelo, string>> = {
  fechaVuelo: '¿Qué día era tu vuelo?',
  precioBoleto: '¿Cuánto pagaste por el boleto?',
  minutosRetraso: '¿Cuánto se retrasó tu vuelo?',
  causa: '¿Qué causa te dio la aerolínea?',
  eleccion: '¿Qué prefieres?',
};

/**
 * Opciones de duración de 07 §5 con los bordes de R12 sin ambigüedad: cada opción es un intervalo
 * que cae entero en un tramo, y «4 horas exactas» es una opción propia. Los minutos que se envían
 * son el borde superior del intervalo (o uno dentro de él), así la cifra es la del tramo elegido.
 */
export const OPCIONES_DURACION = [
  { id: 'hasta_1h', titulo: '1 hora o menos', detalle: 'La ley no fija compensación hasta una hora', minutos: 60, tipo: 'retraso' },
  { id: '1_a_2h', titulo: 'Más de 1 hora, hasta 2 horas', detalle: 'Según la política de la aerolínea', minutos: 120, tipo: 'retraso' },
  { id: '2_a_4h', titulo: 'Más de 2 horas, menos de 4', detalle: 'Descuento mínimo para un vuelo posterior', minutos: 180, tipo: 'retraso' },
  { id: '4h_exactas', titulo: '4 horas exactas', detalle: 'La ley no fija qué toca justo en ese punto', minutos: 240, tipo: 'retraso' },
  { id: 'mas_4h', titulo: 'Más de 4 horas', detalle: 'Las mismas opciones que una cancelación', minutos: 300, tipo: 'retraso' },
  { id: 'cancelado', titulo: 'Lo cancelaron', detalle: 'No llegó a salir', minutos: null, tipo: 'cancelacion' },
] as const satisfies readonly { id: string; titulo: string; detalle: string; minutos: number | null; tipo: TipoVuelo }[];

/** La opción que elige quien tuvo `minutos` de retraso: la que contiene ese valor. */
export function opcionDeMinutos(minutos: number): (typeof OPCIONES_DURACION)[number] {
  const id = tramoDeMinutos(minutos, null);
  return OPCIONES_DURACION.find(o => o.id === id)!;
}

/** 07 §5: la app no decide la causa; registra lo que la aerolínea le dijo a la persona. */
export const OPCIONES_CAUSA = [
  { causa: 'tecnica', titulo: 'Falla técnica', detalle: 'Del avión o mantenimiento' },
  { causa: 'operacion', titulo: 'Tripulación u operación', detalle: 'Faltó personal, reprogramaron' },
  { causa: 'clima', titulo: 'Clima', detalle: 'Tormenta, neblina, ceniza' },
  { causa: 'no_informada', titulo: 'No me dijeron', detalle: 'La pedimos por escrito en tu carta' },
] as const satisfies readonly { causa: CausaVuelo; titulo: string; detalle: string }[];

/** 07 §3: con más de 4 h o cancelación se muestran las tres opciones con su consecuencia. */
export const OPCIONES_ELECCION = [
  { eleccion: 'reembolso', titulo: 'Mi dinero de vuelta', detalle: 'Reintegro del boleto y, además, una indemnización mínima del 25 %' },
  { eleccion: 'vuelo_sustituto', titulo: 'Otro vuelo lo antes posible', detalle: 'Transporte y asistencia; sin la indemnización del 25 %' },
  { eleccion: 'fecha_posterior', titulo: 'Viajar otro día', detalle: 'En la fecha que te convenga y una indemnización mínima del 25 %' },
] as const satisfies readonly { eleccion: Exclude<EleccionVuelo, 'no_eligio'>; titulo: string; detalle: string }[];

export const TEXTO_CAUSA: Readonly<Record<CausaVuelo, string>> = {
  tecnica: 'falla técnica', operacion: 'tripulación u operación', clima: 'clima',
  autoridad: 'disposición de la autoridad', no_informada: 'no te informaron la causa',
};
export const TEXTO_ELECCION: Readonly<Record<EleccionVuelo, string>> = {
  reembolso: 'Tu dinero de vuelta', vuelo_sustituto: 'Otro vuelo lo antes posible',
  fecha_posterior: 'Viajar otro día', no_eligio: 'Sin elegir',
};

/** Retraso o cancelación según el relato escrito. Ante la duda, null: se pregunta. */
export function tipoDelRelato(texto: string | null | undefined): TipoVuelo | null {
  if (!texto) return null;
  const t = texto.toLowerCase();
  const cancelado = /cancel/.test(t);
  const retrasado = /retras|demor|atras[oóa]/.test(t);
  if (cancelado === retrasado) return null;
  return cancelado ? 'cancelacion' : 'retraso';
}

// Números escritos con letra antes de una unidad de tiempo («cuatro horas», «una hora y media»).
const NUMEROS: Readonly<Record<string, number>> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
};
const UNIDAD = String.raw`(?:horas?|hrs?|h|minutos?|mins?)\b`;

function normalDuracion(texto: string): string {
  return texto.toLowerCase().replace(/(\d),(\d)/g, '$1.$2')
    .replace(new RegExp(String.raw`\b(${Object.keys(NUMEROS).join('|')})\s+(?=${UNIDAD})`, 'g'), (_m, n: string) => `${NUMEROS[n]} `);
}

/** Minutos como fracción exacta n/d, sin redondear: «3,999 horas» son 239940/1000. */
type Fraccion = { n: bigint; d: bigint };

function decimal(cifra: string): Fraccion {
  const [entero = '0', fraccion = ''] = cifra.split('.');
  return { n: BigInt(entero + fraccion), d: 10n ** BigInt(fraccion.length) };
}
function sumar(a: Fraccion, b: Fraccion): Fraccion {
  return { n: a.n * b.d + b.n * a.d, d: a.d * b.d };
}
/** −1, 0 o 1 según `a` sea menor, igual o mayor que `minutos`. */
function comparar(a: Fraccion, minutos: number): -1 | 0 | 1 {
  const b = BigInt(minutos) * a.d;
  return a.n < b ? -1 : a.n > b ? 1 : 0;
}
const MINUTOS_SEMANA = 7 * 24 * 60;

/** Minutos exactos dichos en el relato («3 horas», «4 h y media», «90 minutos», «3,999 horas», «3 horas y 59 minutos»). */
function fraccionDelRelato(texto: string | null | undefined): Fraccion | null {
  if (!texto) return null;
  const t = normalDuracion(texto);
  const horas = /(\d{1,6}(?:\.\d{1,6})?)\s*(?:horas?|hrs?|h)\b(\s*y\s*media)?/.exec(t);
  const minutos = /(\d{1,6}(?:\.\d{1,6})?)\s*(?:minutos?|mins?)\b/.exec(t);
  let total: Fraccion | null = null;
  if (horas?.[1]) {
    const h = decimal(horas[1]);
    total = { n: h.n * 60n, d: h.d };
    if (horas[2]) total = sumar(total, { n: 30n, d: 1n });
    if (minutos?.[1] && minutos.index > horas.index) total = sumar(total, decimal(minutos[1]));
  } else if (minutos?.[1]) {
    total = decimal(minutos[1]);
  }
  return total && comparar(total, MINUTOS_SEMANA) < 0 ? total : null;
}

/** Minutos de demora dichos de forma explícita, redondeados solo para mostrarlos; el tramo nunca sale de aquí. */
export function minutosDelRelato(texto: string | null | undefined): number | null {
  const f = fraccionDelRelato(texto);
  return f === null ? null : Math.round(Number(f.n) / Number(f.d));
}

/** Cortes de los tramos del artículo 47 Bis: una cifra exacta justo aquí no decide el tramo por sí sola. */
export const CORTES_RETRASO: readonly number[] = [60, 120, 240];

/** Tramo de R12 con el nombre de su opción de duración; «4h_exactas» es el borde, tramo propio. */
export type TramoDuracion = Exclude<(typeof OPCIONES_DURACION)[number]['id'], 'cancelado'>;

/** Minutos enteros que caen en cada tramo: lo guardado siempre queda dentro del tramo decidido. */
const RANGO_TRAMO: Readonly<Record<TramoDuracion, readonly [number, number]>> = {
  hasta_1h: [0, 60], '1_a_2h': [61, 120], '2_a_4h': [121, 239], '4h_exactas': [240, 240], mas_4h: [241, MINUTOS_SEMANA],
};

function tramoExacto(x: Fraccion): TramoDuracion {
  return comparar(x, 60) <= 0 ? 'hasta_1h' : comparar(x, 120) <= 0 ? '1_a_2h' : comparar(x, 240) < 0 ? '2_a_4h'
    : comparar(x, 240) === 0 ? '4h_exactas' : 'mas_4h';
}

/**
 * La duración del relato es un intervalo: «más de X» es (X, ∞); «menos de X» o «casi X», [0, X); una cifra
 * sola, [X, X]. El relato decide el tramo solo si el intervalo entero cae en uno, con el borde exacto (60, 120
 * o 240) como tramo propio; si toca o cruza un borde, o la cifra exacta es un borde, `tramo` es null y se
 * pregunta. `minutos` es el entero que se guarda: dentro del tramo y coherente con la cota.
 */
export function duracionDelRelato(texto: string | null | undefined): { cota: DuracionRetraso['cota']; tramo: TramoDuracion | null; minutos: number | null } | null {
  const x = fraccionDelRelato(texto);
  if (x === null || !texto) return null;
  const t = normalDuracion(texto);
  // La misma cifra que toma `fraccionDelRelato`: primero las horas, si no, los minutos.
  const cifra = /\d+(?:\.\d+)?\s*(?:horas?|hrs?|h)\b/.exec(t) ?? /\d+(?:\.\d+)?\s*(?:minutos?|mins?)\b/.exec(t);
  const antes = cifra ? t.slice(Math.max(0, cifra.index - 24), cifra.index) : '';
  const cota = /\b(?:m[aá]s\s+de|arriba\s+de|por\s+encima\s+de)\s*$/.test(antes) ? 'mas_de'
    : /\b(?:menos\s+de|casi)\s*$/.test(antes) ? 'menos_de' : 'exacta';
  const abajo = Number(x.n / x.d);
  const arriba = abajo + (x.n % x.d === 0n ? 0 : 1);
  if (cota === 'mas_de') {
    // (X, ∞) queda entero sobre 240 solo si X ≥ 240.
    return comparar(x, 240) >= 0 ? { cota, tramo: 'mas_4h', minutos: Math.max(240, abajo) } : { cota, tramo: null, minutos: null };
  }
  if (cota === 'menos_de') {
    // [0, X) queda entero en «1 hora o menos» solo si X ≤ 60.
    return x.n > 0n && comparar(x, 60) <= 0 ? { cota, tramo: 'hasta_1h', minutos: Math.min(60, arriba) } : { cota, tramo: null, minutos: null };
  }
  if (CORTES_RETRASO.some(c => comparar(x, c) === 0)) return { cota, tramo: null, minutos: null };
  const tramo = tramoExacto(x);
  const [min, max] = RANGO_TRAMO[tramo];
  return { cota, tramo, minutos: Math.min(max, Math.max(min, Math.round(Number(x.n) / Number(x.d)))) };
}

/**
 * Tramo de unos minutos guardados con su cota. Una cifra exacta (respuesta de la persona o caso guardado sin
 * cota) decide siempre, con el borde como tramo propio (EV-123). Una cota decide solo si su intervalo entero
 * cae en un tramo; si no, null: hay que preguntar la duración.
 */
export function tramoDeMinutos(minutos: number, duracion: DuracionRetraso | null | undefined): TramoDuracion | null {
  if (duracion?.cota === 'mas_de') return minutos >= 240 ? 'mas_4h' : null;
  if (duracion?.cota === 'menos_de') return minutos > 0 && minutos <= 60 ? 'hasta_1h' : null;
  return tramoExacto({ n: BigInt(minutos), d: 1n });
}

type CasoVuelo = Pick<Caso, 'respuestas' | 'vuelo' | 'relatoEscrito'> & { relato?: Caso['relato']; estado?: Caso['estado']; error?: Caso['error'] };

/** El día más antiguo que se acepta como fecha de un vuelo reclamado. */
export const FECHA_VUELO_MINIMA = '2000-01-01';

/** Una fecha de vuelo válida: desde FECHA_VUELO_MINIMA hasta hoy en la zona del país del caso (nunca la del navegador). */
export function fechaVueloValida(fecha: string, hoy: string): boolean {
  return fecha >= FECHA_VUELO_MINIMA && fecha <= hoy;
}

/**
 * La corrida terminó en FALTA_FECHA: se pregunta la fecha, nunca se inventa. También si ya había una respuesta
 * (la corrida la descartó), para que el caso siempre se pueda corregir.
 */
export function pideFechaVuelo(caso: CasoVuelo): boolean {
  return caso.estado === 'error' && caso.error?.codigo === 'FALTA_FECHA';
}

export function situacionParcial(caso: CasoVuelo): SituacionParcial {
  const r: RespuestasDatos = caso.respuestas ?? {};
  const s = caso.vuelo?.situacion ?? null;
  const texto = caso.relatoEscrito ?? caso.relato?.transcripcion ?? null;
  const tipo = r.tipoVuelo ?? s?.tipo ?? tipoDelRelato(texto);
  const { minutos, duracion } = duracionDeSituacion(r, s, tipo === 'retraso' ? texto : null);
  return {
    tipo,
    minutosRetraso: tipo === 'cancelacion' ? null : minutos,
    duracionRetraso: tipo === 'cancelacion' ? null : duracion,
    causa: r.causa ?? s?.causa ?? null,
    eleccion: r.eleccion ?? s?.eleccion ?? null,
    precioBoleto: r.precioBoleto ?? caso.vuelo?.precioBoleto ?? s?.precioBoleto ?? null,
  };
}

/**
 * La duración del retraso por orden de autoridad: la respuesta de la persona, lo ya guardado y, al final, el relato.
 * Del relato, solo un intervalo que cae entero en un tramo lo decide; si toca o cruza un corte, o es una cifra exacta
 * justo en uno (60, 120 o 240), queda en null y se pregunta.
 */
function duracionDeSituacion(r: RespuestasDatos, s: SituacionVuelo | null, texto: string | null): { minutos: number | null; duracion: DuracionRetraso | null } {
  if (r.minutosRetraso !== undefined) return { minutos: r.minutosRetraso, duracion: { origen: 'respuesta', cota: 'exacta' } };
  if (s?.minutosRetraso != null) {
    const duracion = s.duracionRetraso ?? null;
    return tramoDeMinutos(s.minutosRetraso, duracion) === null ? { minutos: null, duracion: null } : { minutos: s.minutosRetraso, duracion };
  }
  const delRelato = duracionDelRelato(texto);
  if (!delRelato?.tramo || delRelato.minutos === null) return { minutos: null, duracion: null };
  return { minutos: delRelato.minutos, duracion: { origen: 'relato', cota: delRelato.cota } };
}

/** Con esta situación, ¿la ley ofrece las opciones de la cancelación? (fr. V b y VI). */
export function pideEleccion(s: SituacionParcial): boolean {
  if (s.causa === 'clima' || s.causa === 'autoridad') return false;
  if (s.tipo === 'cancelacion') return true;
  return s.tipo === 'retraso' && s.minutosRetraso !== null && tramoDeMinutos(s.minutosRetraso, s.duracionRetraso) === 'mas_4h';
}

/**
 * R17: todo lo que falta, en el orden de 07 §5, una pregunta por pantalla.
 * La elección depende de la duración y la causa: se declara cuando ya se sabe que hace falta,
 * o mientras esos datos sigan sin responder (la interfaz la omite si al final no aplica).
 */
export function preguntasVuelo(caso: CasoVuelo): PreguntaVuelo[] {
  const s = situacionParcial(caso);
  const faltan: CampoVuelo[] = [];
  // El mismo rango que la interfaz: fuera de él el precio se vuelve a preguntar y la corrida no parte.
  if (!precioValido(s.precioBoleto)) faltan.push('precioBoleto');
  if (s.tipo === null || (s.tipo === 'retraso' && s.minutosRetraso === null)) faltan.push('minutosRetraso');
  if (s.causa === null) faltan.push('causa');
  const eleccionPendiente = s.eleccion === null || s.eleccion === 'no_eligio';
  const aunNoSeSabe = s.tipo === null || (s.tipo === 'retraso' && s.minutosRetraso === null) || s.causa === null;
  if (eleccionPendiente && (pideEleccion(s) || (aunNoSeSabe && s.causa !== 'clima' && s.causa !== 'autoridad'))) {
    faltan.push('eleccion');
  }
  if (pideFechaVuelo(caso)) faltan.unshift('fechaVuelo');
  return faltan.map(campo => ({ campo, pregunta: PREGUNTAS_VUELO[campo] }));
}

/** Las preguntas que de verdad quedan con las respuestas locales ya dadas. */
export function preguntasPendientes(caso: CasoVuelo, locales: RespuestasDatos): PreguntaVuelo[] {
  const respuestas = { ...caso.respuestas, ...locales };
  const s = situacionParcial({ ...caso, respuestas });
  // La fecha que la persona acaba de responder en pantalla cierra la pregunta (la guardada antes no: la corrida la descartó).
  return preguntasVuelo({ ...caso, respuestas }).filter(p => p.campo !== 'fechaVuelo' || !locales.fechaVuelo)
    .filter(p => p.campo !== 'eleccion' || pideEleccion(s)
    || s.tipo === null || (s.tipo === 'retraso' && s.minutosRetraso === null) || s.causa === null);
}

/** Rango único del precio del boleto, en pesos, para la interfaz y el servidor. */
export const PRECIO_MINIMO = PRECIO_BOLETO_MINIMO;
export const PRECIO_MAXIMO = PRECIO_BOLETO_MAXIMO;
export function precioValido(precio: number | null | undefined): precio is number {
  return typeof precio === 'number' && Number.isFinite(precio) && precio >= PRECIO_MINIMO && precio <= PRECIO_MAXIMO;
}

/** Convierte un texto de monto («1,749.00», «$1749», «1749,50») en pesos, o null si no sirve. */
export function leerMonto(texto: string): number | null {
  const limpio = texto.trim().replace(/[$\s]|mxn/gi, '');
  if (!/^\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(limpio)) return null;
  const normal = /,\d{1,2}$/.test(limpio) && !limpio.includes('.') ? limpio.replace(',', '.') : limpio.replace(/,/g, '');
  const valor = Number(normal);
  return precioValido(valor) ? valor : null;
}
