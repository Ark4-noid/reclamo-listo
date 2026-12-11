// Carta de cobro por plantilla: filas, montos y citas son bloques por código (§6, Redactor).
// El validador comprueba montos y fechas contra las filas, secuencias de 8 dígitos y la lista negra (§6, Revisor).
import {
  ErrorReclamo, textoCarta, type Carta, type Caso, type Cobro, type Fecha, type Movimiento, type ProblemaCarta,
} from '@/contracts';
import { LFPC } from '@/legal';
import { fechaLarga, fechaSinAnio, monto, montoConMoneda } from '@/lib/fechas';
import { textoPlazoSinAnio, venceAclaracion } from './plazos';
import type { EntradaPlantillaTipo } from '../contrato';
import {
  problema, revisarDatosPersonales, revisarEnlaces, revisarInstrucciones, revisarListaNegra,
} from '../defecto/filtros';
import { cifrasLargas } from './borde';
import { NORMAS_VIA } from './normas';

const LTOSF = 'Ley para la Transparencia y Ordenamiento de los Servicios Financieros';

function filasDe(cobro: Cobro): Movimiento[] {
  return cobro.movimientos.filter(m => cobro.senalados.includes(m.n)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.n - b.n);
}

/** Filas que se mencionan: las reclamadas y, en un duplicado, su pareja original. */
export function filasDeContexto(cobro: Cobro): Movimiento[] {
  const enGrupo = new Set(cobro.senalados);
  for (const a of cobro.anomalias) {
    if (a.tipo === 'duplicado' && a.movimientos.some(n => cobro.senalados.includes(n))) a.movimientos.forEach(n => enGrupo.add(n));
  }
  return cobro.movimientos.filter(m => enGrupo.has(m.n)).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.n - b.n);
}

export function esDuplicado(cobro: Cobro): boolean {
  return cobro.anomalias.some(a => a.tipo === 'duplicado' && a.movimientos.some(n => cobro.senalados.includes(n)));
}

const MAX_COMERCIO = 40;
const nombreCorto = (c: string) => (c.length <= MAX_COMERCIO ? c : `${c.slice(0, MAX_COMERCIO - 1).trimEnd()}…`);

/** Una carta va a un solo comercio (procesar lo garantiza): el nombre va una vez y cada fila lleva fecha y monto. */
function listaFilas(filas: readonly Movimiento[], sinAnio: boolean): string {
  // Without the year written in the statement, the letter states only day and month: it never asserts a guessed year.
  return filas.map(m => `${sinAnio ? fechaSinAnio(m.fecha) : fechaLarga(m.fecha)}, ${montoConMoneda(m.monto, m.moneda)}`).join('; ');
}

/**
 * Filas reclamadas con fecha y monto, siempre: nunca se sustituyen por un total (revisión #80).
 * Con a lo sumo 5 cargos de un comercio de hasta 40 caracteres el bloque cabe en 400; si la pareja del duplicado
 * no cabe, se omite la pareja y quedan las reclamadas.
 */
export function bloqueFilas(cobro: Cobro): string {
  const reclamadas = filasDe(cobro);
  const comercio = nombreCorto(reclamadas[0]?.comercio ?? 'el comercio');
  const corte = cobro.fechaCorte ? ` Fecha de corte del estado de cuenta: ${fechaLarga(cobro.fechaCorte)}.` : '';
  const uno = reclamadas.length === 1;
  const intro = cobro.via === 'banco'
    ? `En mi estado de cuenta ${uno ? 'aparece este cargo' : 'aparecen estos cargos'} de ${comercio} que no reconozco`
    : `En mi estado de cuenta aparecen estos cargos de ${comercio}`;
  const conContexto = `${intro}: ${listaFilas(cobro.via === 'banco' ? reclamadas : filasDeContexto(cobro), cobro.anioSupuesto === true)}.${corte}`;
  if (conContexto.length <= 400) return conContexto;
  const soloReclamadas = `${intro}: ${listaFilas(reclamadas, cobro.anioSupuesto === true)}.${corte}`;
  if (soloReclamadas.length <= 400) return soloReclamadas;
  throw new ErrorReclamo('ESTADO_INVALIDO');
}

function parrafoHechos(cobro: Cobro, comercio: string): string {
  if (cobro.via === 'banco') {
    return cobro.viaOrigen === 'por_defecto'
      ? 'No reconozco esta operación y no tengo constancia de haberla autorizado.'
      : 'No hice esa operación y no la autoricé.';
  }
  if (esDuplicado(cobro)) {
    return `Hice una sola compra en ${comercio} y el mismo cargo aparece más de una vez.`.slice(0, 500);
  }
  return `El cargo de ${comercio} no corresponde a lo que acordé pagar.`.slice(0, 500);
}

/** Without the year in the statement, `plazoSinAnio` (from `textoPlazoSinAnio`) replaces the claim of being on time. */
function bloqueLey(via: Cobro['via'], plazoSinAnio: string | null): string {
  if (via === 'comercio') {
    return `Con base en el artículo 7 de la ${LFPC}, el proveedor debe respetar los precios y condiciones ofrecidos.`;
  }
  if (plazoSinAnio) {
    return `Con base en el artículo 23, fracción I, de la ${LTOSF}, presento esta solicitud de aclaración. ` +
      `Mi estado de cuenta no muestra el año de la operación. ${plazoSinAnio} ` +
      'Solicito el dictamen por escrito dentro del plazo de su fracción II. ' +
      'Conforme a su fracción V, mientras la aclaración no se resuelva, solicito que esta cantidad no se reporte como vencida.';
  }
  return `Con base en el artículo 23, fracción I, de la ${LTOSF}, presento esta solicitud de aclaración dentro de los ` +
    'noventa días naturales que prevé, y solicito el dictamen por escrito dentro del plazo de su fracción II. ' +
    'Conforme a su fracción V, mientras la aclaración no se resuelva, solicito que esta cantidad no se reporte como vencida.';
}

function peticion(cobro: Cobro): string {
  const total = montoConMoneda(cobro.montoReclamado, 'MXN');
  if (cobro.via === 'banco') return `Solicito la aclaración de ${total} y, si procede, la cancelación del cargo o el abono de esa cantidad.`;
  return esDuplicado(cobro)
    ? `Solicito la devolución de ${total}, el monto cobrado de más, por el mismo medio con el que pagué.`
    : `Solicito la devolución de ${total} por el mismo medio con el que pagué.`;
}

/** Carta completa del cobro. No usa modelo. `nombre` no entra al texto: lo agrega la firma común. */
export function cartaCobro(caso: Caso, entrada: EntradaPlantillaTipo): Carta {
  const cobro = caso.cobro;
  if (!cobro) throw new ErrorReclamo('ESTADO_INVALIDO');
  const comercio = filasDe(cobro)[0]?.comercio ?? 'el comercio';
  return {
    asunto: cobro.via === 'banco' ? 'Solicitud de aclaración de un cargo no reconocido'
      : esDuplicado(cobro) ? 'Solicitud de devolución de un cobro duplicado' : 'Solicitud de devolución de un cobro indebido',
    destinatario: (cobro.via === 'banco' ? 'Área de aclaraciones del banco emisor de mi tarjeta' : `Atención a clientes de ${comercio}`).slice(0, 160),
    bloqueCompra: bloqueFilas(cobro),
    bloqueLey: bloqueLey(cobro.via, cobro.anioSupuesto ? textoPlazoSinAnio(venceAclaracion(cobro, entrada.hoy), entrada.hoy) : null),
    parrafoFalla: parrafoHechos(cobro, comercio),
    parrafoPeticion: peticion(cobro),
    plazoRespuestaDiasHabiles: 5,
    normasCitadas: [...NORMAS_VIA[cobro.via]],
    version: entrada.version,
    fecha: entrada.hoy,
    origen: 'plantilla',
  };
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FECHA_ESCRITA = new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')}) de (\\d{4})\\b`, 'gi');
const MONTO_ESCRITO = /\$\s?\d[\d,.]*/g;
const PROHIBIDAS: readonly [RegExp, string][] = [
  [/\bdej[ae]s? de pagar\b/i, 'La suspensión del pago es condicional: la carta no dice «deja de pagar».'],
  [/\bpresentamos\b/i, 'La carta habla por la persona; no dice «presentamos».'],
];

function fechaDeTexto(d: string, mes: string, a: string): Fecha {
  return `${a}-${String(MESES.indexOf(mes.toLowerCase()) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
}

/** Revisor por código del cobro (EV-90, EV-93). Lista vacía = la carta puede enviarse. */
export function validarCartaCobro(caso: Caso, hoy: Fecha): ProblemaCarta[] {
  const { carta, cobro } = caso;
  if (!carta || !cobro) return [problema('dato_incorrecto', 'Falta la carta o el cobro.')];
  const texto = [carta.asunto, carta.destinatario, textoCarta(carta)].join('\n');
  const problemas: ProblemaCarta[] = [
    ...revisarListaNegra(texto), ...revisarDatosPersonales(texto), ...revisarEnlaces(texto), ...revisarInstrucciones(texto),
  ];
  // También en grupos («4111/1111/…», «4111 1111», dígitos de otros sistemas); las fechas numéricas no cuentan.
  for (const cifra of cifrasLargas(texto)) {
    problemas.push(problema('dato_personal_de_mas', 'La carta no puede llevar una secuencia de 8 dígitos o más.', `${cifra.replace(/\D/g, '').length} dígitos`));
  }
  for (const [patron, detalle] of PROHIBIDAS) if (patron.test(texto)) problemas.push(problema('tono', detalle));
  // Solo los montos de las filas reclamadas (y su pareja duplicada) y el total: no cualquier monto del estado de cuenta.
  const montos = new Set([...filasDeContexto(cobro).map(m => monto(m.monto, m.moneda)), monto(cobro.montoReclamado, 'MXN')]);
  for (const m of texto.matchAll(MONTO_ESCRITO)) {
    const limpio = m[0].replace(/\s/g, '').replace(/[.,]$/, '');
    if (!montos.has(limpio)) problemas.push(problema('dato_incorrecto', 'Un monto de la carta no coincide con las filas del estado de cuenta.', limpio));
  }
  const fechas = new Set<Fecha>([...cobro.movimientos.map(m => m.fecha), carta.fecha, hoy,
    ...(cobro.fechaCorte ? [cobro.fechaCorte] : []), ...cobro.movimientos.flatMap(m => (m.fechaCorte ? [m.fechaCorte] : []))]);
  for (const m of texto.matchAll(FECHA_ESCRITA)) {
    if (!fechas.has(fechaDeTexto(m[1]!, m[2]!, m[3]!))) problemas.push(problema('dato_incorrecto', 'Una fecha de la carta no coincide con las filas.', m[0]));
  }
  const permitidas = new Set(NORMAS_VIA[cobro.via]);
  for (const id of carta.normasCitadas) {
    if (!permitidas.has(id)) problemas.push(problema('cita_no_respaldada', `La vía ${cobro.via} no cita ${id}.`, id));
  }
  if (cobro.via === 'banco' && /profeco/i.test(texto)) problemas.push(problema('dato_incorrecto', 'La vía del banco no menciona a Profeco.'));
  return problemas;
}
