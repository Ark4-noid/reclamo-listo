// Núcleo puro: 07-vuelos-mx, corregido por R12 y el cotejo L0. No decide la causa.
import type { CodigoError, CompensacionVuelo, ConceptoCompensacion, SituacionVuelo } from '@/contracts';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';
import { tramoDeMinutos } from './datos';

export interface OpcionesCalculoVuelo {
  /** Países confirmados por quien llama; no se infieren desde nombres de ciudades. */
  paisOrigen: string;
  paisDestino: string;
}

const NATURALEZA = {
  descuento: 'descuento_vuelo_posterior', dinero: 'dinero', servicio: 'servicio',
  /** 1 a 2 h: la ley remite a la política de la aerolínea (descuentos, alimentos o ambos), sin cifra. */
  politica: 'politica_aerolinea',
} as const;
export interface ConceptoCalculado extends ConceptoCompensacion {
  montoCentavos: number | null;
  naturaleza: (typeof NATURALEZA)[keyof typeof NATURALEZA];
  formula: string;
}
export interface FundamentoVuelo {
  id: CompensacionVuelo['normas'][number];
  cita: string;
  fuenteUrl: string;
}
/** Extensión local: el integrador puede promover estos metadatos a los contratos. */
export interface CompensacionCalculada extends CompensacionVuelo {
  conceptos: ConceptoCalculado[];
  fundamentos: FundamentoVuelo[];
  condicionada: boolean;
  bordeSinRegla: boolean;
}
export interface ErrorCalculoVuelo {
  codigo: CodigoError;
  campo: string;
  mensaje: string;
  seRecupera: true;
}
export type ResultadoCompensacionVuelo =
  | { compensacion: CompensacionCalculada; error: null }
  | { compensacion: null; error: ErrorCalculoVuelo };

const CAUSAS = {
  tecnica: 'atribuible', operacion: 'atribuible', no_informada: 'no_informada',
  clima: 'no_atribuible', autoridad: 'no_atribuible',
} as const;
const ELECCIONES = { reembolso: true, vuelo_sustituto: true, fecha_posterior: true, no_eligio: true } as const;
const TIPOS = { retraso: true, cancelacion: true } as const;
const NORMA = {
  retraso: 'mx-lac47bis-v-a', largo: 'mx-lac47bis-v-b',
  cancelacion: 'mx-lac47bis-vi', pago: 'mx-lac47bis-pago',
} as const satisfies Record<string, FundamentoVuelo['id']>;
const CONDICION = 'Si la causa es de la aerolínea';
/** R12: con causa no informada, ni la fórmula se muestra como cifra incondicional. */
const condicionar = (formula: string, condicionada: boolean) => (condicionada ? `${CONDICION}: ${formula}` : formula);
const SIN_CIFRA = 'Sin cifra: se solicita la compensación que corresponda conforme al artículo 47 Bis.';

function propia<T extends object>(tabla: T, valor: unknown): valor is keyof T {
  return typeof valor === 'string' && Object.hasOwn(tabla, valor);
}

function error(codigo: CodigoError, campo: string, mensaje: string): ResultadoCompensacionVuelo {
  return { compensacion: null, error: { codigo, campo, mensaje, seRecupera: true } };
}

/** Decimal a centavos enteros: mitades hacia arriba, incluso con notación exponencial.
 * Nunca multiplica pesos binarios por un porcentaje. Rechaza importes sin centavos seguros.
 */
function centavos(valor: unknown): bigint | null {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) return null;
  const [decimal = '', exponente = '0'] = valor.toString().split('e');
  const [entero = '', fraccion = ''] = decimal.split('.');
  const digitos = BigInt(entero + fraccion);
  const escala = Number(exponente) - fraccion.length + 2;
  const divisor = 10n ** BigInt(Math.max(0, -escala));
  const monto = escala >= 0 ? digitos * 10n ** BigInt(escala) : (digitos + divisor / 2n) / divisor;
  return monto > 0n && monto <= BigInt(Number.MAX_SAFE_INTEGER) ? monto : null;
}

function pesos(monto: bigint): string {
  const entero = (monto / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${entero}.${(monto % 100n).toString().padStart(2, '0')}`;
}

/**
 * Mínimo legal en centavos enteros: techo de `base × numerador / denominador`.
 * La ley dice «no inferior a» (fr. V a: «no podrán ser menores al 7.5%»; fr. VI: «no inferior al
 * veinticinco por ciento»). El menor importe pagable en centavos que cumple esa condición es el techo:
 * 7,5 % × $10.02 = $0.7515 → $0.76 (con mitades hacia arriba saldría $0.75, que queda por debajo).
 * Con los ejemplos de la spec no cambia nada: 131.175 → 131.18 y 437.25 es exacto.
 */
export function minimoEnCentavos(base: bigint, numerador: bigint, denominador: bigint): bigint {
  return (base * numerador + denominador - 1n) / denominador;
}

function concepto(
  tipo: ConceptoCompensacion['tipo'], base: bigint, numerador: bigint, denominador: bigint,
  porcentaje: number | null, etiqueta: string, condicionada: boolean,
): ConceptoCalculado {
  const monto = minimoEnCentavos(base, numerador, denominador);
  const formula = condicionar(
    `${porcentaje === null ? '100' : porcentaje === 7.5 ? '7,5' : porcentaje} % × ${pesos(base)} = ${pesos(monto)}`, condicionada);
  return {
    tipo, porcentaje, monto: Number(monto) / 100, base: Number(base) / 100,
    montoCentavos: Number(monto), formula,
    naturaleza: tipo === 'descuento_minimo' ? NATURALEZA.descuento : NATURALEZA.dinero,
    texto: `${condicionada ? `${CONDICION}, p` : 'P'}odrías tener derecho a al menos ${pesos(monto)} ${etiqueta}.`,
  };
}

function asistencia(texto: string, naturaleza: ConceptoCalculado['naturaleza'] = NATURALEZA.servicio): ConceptoCalculado {
  return { tipo: 'asistencia', porcentaje: null, monto: null, base: null, montoCentavos: null,
    naturaleza, texto, formula: SIN_CIFRA };
}

function resultado(
  tramo: CompensacionVuelo['tramo'], normas: FundamentoVuelo['id'][],
  conceptos: ConceptoCalculado[], condicionada: boolean, avisos: string[] = [],
): ResultadoCompensacionVuelo {
  const fundamentos = normas.map(id => {
    const norma = NORMAS_VUELOS_MX.find(n => n.id === id)!;
    return { id, cita: norma.cita, fuenteUrl: norma.fuenteUrl };
  });
  return { error: null, compensacion: {
    tramo, normas, conceptos, fundamentos, condicionada, bordeSinRegla: tramo === 'exactamente_4h',
    formula: conceptos.find(c => c.porcentaje !== null)?.formula ?? SIN_CIFRA,
    // Bajo 60 minutos no hay compensación legal: los avisos sobre la causa no aportan y confunden.
    avisos: [
      ...(condicionada && tramo !== 'menos_de_1h' ? [`${CONDICION}. La carta pide la causa por escrito y la compensación si le es atribuible.`] : []),
      ...(!condicionada && tramo !== 'causa_no_atribuible' && tramo !== 'menos_de_1h' ? ['Aplica si la causa es de la aerolínea; el cálculo no determina su responsabilidad.'] : []),
      ...avisos,
    ],
  } };
}

/**
 * Recibe los datos del contrato (parciales mientras se completan) y el alcance confirmado.
 * Los montos se redondean a centavos antes de aplicar porcentajes; los cálculos usan bigint.
 * `parteNoRealizada` expresa un viaje parcial confirmado y solo se usa en cancelación (R12).
 */
export function calcularCompensacionVuelo(
  situacion: Partial<SituacionVuelo> | null | undefined, opciones: OpcionesCalculoVuelo,
): ResultadoCompensacionVuelo {
  if (opciones?.paisOrigen !== 'MX' || opciones?.paisDestino !== 'MX') {
    return error('VUELO_FUERA_DE_ALCANCE', 'ruta', 'Por ahora solo vemos vuelos nacionales en México.');
  }
  if (!situacion || !propia(TIPOS, situacion.tipo)) {
    // La pregunta de la duración ofrece «Lo cancelaron»: responde las dos cosas. El catálogo de
    // DATOS_INVALIDOS habla de nombre, correo y foto, que aquí no aplica.
    return error('FALTA_DURACION_RETRASO', 'tipo', '¿Qué pasó con tu vuelo? ¿Se retrasó o lo cancelaron?');
  }
  if (!propia(CAUSAS, situacion.causa)) {
    return error('FALTA_CAUSA', 'causa', '¿Qué causa te dio la aerolínea?');
  }
  const precio = centavos(situacion.precioBoleto);
  if (precio === null) return error('FALTA_PRECIO_BOLETO', 'precioBoleto', '¿Cuánto pagaste por el boleto?');
  const minutos = situacion.minutosRetraso;
  if ((situacion.tipo === 'retraso' && minutos == null)
    || (minutos != null && (!Number.isSafeInteger(minutos) || minutos < 0))) {
    return error('FALTA_DURACION_RETRASO', 'minutosRetraso', '¿Cuánto se retrasó tu vuelo?');
  }
  // Una cota del relato es un intervalo: decide solo si cae entero en un tramo («más de 240» nunca es el borde).
  const tramoRetraso = situacion.tipo === 'retraso' ? tramoDeMinutos(minutos!, situacion.duracionRetraso) : null;
  if (situacion.tipo === 'retraso' && tramoRetraso === null) {
    return error('FALTA_DURACION_RETRASO', 'minutosRetraso', '¿Cuánto se retrasó tu vuelo?');
  }
  const parte = situacion.parteNoRealizada == null ? null : centavos(situacion.parteNoRealizada);
  if (situacion.parteNoRealizada != null && (parte === null || parte > precio
    || situacion.parteNoRealizada > situacion.precioBoleto!)) {
    return error('FALTA_PRECIO_BOLETO', 'parteNoRealizada', 'Confirma el precio de la parte no realizada del viaje.');
  }
  const causa = CAUSAS[situacion.causa];
  const cancelacion = situacion.tipo === 'cancelacion';
  if (causa === 'no_atribuible') {
    return resultado('causa_no_atribuible', [cancelacion ? NORMA.cancelacion : NORMA.retraso], [], false,
      ['La carta pide la causa por escrito y la asistencia que corresponda; no se calcula una cifra.']);
  }
  const condicionada = causa === 'no_informada';
  if (tramoRetraso === 'hasta_1h') {
    return resultado('menos_de_1h', [NORMA.retraso], [], condicionada,
      ['Hasta 60 minutos inclusive no se calcula compensación conforme a la fracción V, inciso a).']);
  }
  if (tramoRetraso === '1_a_2h') {
    return resultado('de_1_a_2h', [NORMA.retraso], [asistencia(
      `${condicionada ? `${CONDICION}, p` : 'P'}odrías tener derecho a al menos descuentos para vuelos posteriores al mismo destino o alimentos y bebidas, según la política de la aerolínea.`,
      NATURALEZA.politica,
    )], condicionada);
  }
  if (tramoRetraso === '2_a_4h') {
    return resultado('de_2_a_4h', [NORMA.retraso], [concepto(
      'descuento_minimo', precio, 75n, 1000n, 7.5, 'de descuento para un vuelo posterior al mismo destino', condicionada,
    )], condicionada);
  }
  if (tramoRetraso === '4h_exactas') {
    return resultado('exactamente_4h', [NORMA.retraso, NORMA.largo], [], condicionada,
      ['Borde sin regla: exactamente 240 minutos. La carta cita el artículo 47 Bis y solicita la compensación que corresponda.']);
  }
  const eleccion = situacion.eleccion;
  if (!propia(ELECCIONES, eleccion) || eleccion === 'no_eligio') {
    return error('FALTA_ELECCION', 'eleccion', '¿Prefieres reintegro, transporte sustituto o viajar en fecha posterior?');
  }
  const tramo = cancelacion ? 'cancelacion' : 'mas_de_4h';
  const normas: FundamentoVuelo['id'][] = cancelacion ? [NORMA.cancelacion] : [NORMA.largo, NORMA.cancelacion];
  const avisos = cancelacion ? [] : ['Con más de 4 horas de demora, la ley da las mismas opciones que ante una cancelación (art. 47 Bis, fracción V, inciso b).'];
  if (eleccion === 'vuelo_sustituto') {
    return resultado(tramo, normas, [asistencia(
      `${condicionada ? `${CONDICION}, p` : 'P'}odrías tener derecho a al menos transporte en el primer vuelo disponible, comunicaciones, alimentos y, si hace falta, hospedaje y traslados.`,
    )], condicionada, avisos);
  }
  const base = cancelacion && parte !== null ? parte : precio;
  const conceptos = [concepto('indemnizacion_minima', base, 25n, 100n, 25, 'de indemnización', condicionada)];
  if (eleccion === 'reembolso') {
    conceptos.push(concepto('reintegro', base, 1n, 1n, null, 'de reintegro', condicionada));
  } else {
    conceptos.push(asistencia(`${condicionada ? `${CONDICION}, p` : 'P'}odrías tener derecho a al menos transporte en una fecha posterior que te convenga.`));
  }
  return resultado(tramo, [...normas, NORMA.pago], conceptos, condicionada, [
    ...avisos, 'La ley establece un máximo de diez días naturales desde tu reclamación para pagar la indemnización.',
  ]);
}
