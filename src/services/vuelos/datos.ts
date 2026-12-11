// Datos de un caso de vuelo (07 §5, R12, R17). Puro y sin dependencias de servidor:
// lo usan el módulo, para declarar qué falta, y la pantalla, para hacer las preguntas.
import { PRECIO_BOLETO_MAXIMO, PRECIO_BOLETO_MINIMO, type CausaVuelo, type Caso, type EleccionVuelo, type RespuestasDatos, type SituacionVuelo } from '@/contracts';

export type TipoVuelo = SituacionVuelo['tipo'];
export type CampoVuelo = 'fechaVuelo' | 'precioBoleto' | 'minutosRetraso' | 'causa' | 'eleccion';
export type PreguntaVuelo = { campo: CampoVuelo; pregunta: string };

/** Lo que se sabe de la situación, juntando respuestas, lo ya guardado y el relato escrito. */
export type SituacionParcial = {
  tipo: TipoVuelo | null;
  minutosRetraso: number | null;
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
  const id = minutos <= 60 ? 'hasta_1h' : minutos <= 120 ? '1_a_2h' : minutos < 240 ? '2_a_4h' : minutos === 240 ? '4h_exactas' : 'mas_4h';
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

/** Minutos de demora dichos de forma explícita («3 horas», «4 h y media», «90 minutos»). */
export function minutosDelRelato(texto: string | null | undefined): number | null {
  if (!texto) return null;
  const t = texto.toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const horas = /(\d+(?:\.\d+)?)\s*(?:horas?|hrs?|h)\b(\s*y\s*media)?/.exec(t);
  const minutos = /(\d+)\s*(?:minutos?|mins?)\b/.exec(t);
  if (horas?.[1]) {
    const total = Number(horas[1]) * 60 + (horas[2] ? 30 : 0) + (minutos?.[1] && minutos.index > horas.index ? Number(minutos[1]) : 0);
    return Number.isSafeInteger(Math.round(total)) && total >= 0 && total < 7 * 24 * 60 ? Math.round(total) : null;
  }
  if (minutos?.[1]) {
    const total = Number(minutos[1]);
    return total < 7 * 24 * 60 ? total : null;
  }
  return null;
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
  const minutos = r.minutosRetraso ?? s?.minutosRetraso ?? (tipo === 'retraso' ? minutosDelRelato(texto) : null);
  return {
    tipo,
    minutosRetraso: tipo === 'cancelacion' ? null : minutos,
    causa: r.causa ?? s?.causa ?? null,
    eleccion: r.eleccion ?? s?.eleccion ?? null,
    precioBoleto: r.precioBoleto ?? caso.vuelo?.precioBoleto ?? s?.precioBoleto ?? null,
  };
}

/** Con esta situación, ¿la ley ofrece las opciones de la cancelación? (fr. V b y VI). */
export function pideEleccion(s: SituacionParcial): boolean {
  if (s.causa === 'clima' || s.causa === 'autoridad') return false;
  if (s.tipo === 'cancelacion') return true;
  return s.tipo === 'retraso' && s.minutosRetraso !== null && s.minutosRetraso > 240;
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
