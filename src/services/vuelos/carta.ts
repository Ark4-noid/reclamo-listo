// Carta a la aerolínea (07 §4-6, R12). La cifra, la fórmula y la cita son bloques de código; el
// Redactor solo puede aportar el párrafo de los hechos, y solo si pasa los filtros.
import {
  textoCarta, type Carta, type Caso, type CompensacionVuelo, type Fecha, type Hechos,
  type NormaId, type ProblemaCarta, type SituacionVuelo, type Vuelo,
} from '@/contracts';
import { FUENTE_OJN_LAC } from '@/legal/norma-verificada';
import { fechaLarga } from '@/lib/fechas';
import { fechasPermitidas, revisarTextoLibre } from '@/services/tipos/defecto/validadores';
import { TEXTO_CAUSA } from './datos';
import { aCentavos, pesos } from './vista';

/** Un caso de vuelo ya con sus datos: lo que necesitan la plantilla y el validador. */
export type CasoCarta = { vuelo: Vuelo; hechos: Hechos };

const DEMORA: Readonly<Record<CompensacionVuelo['tramo'], string>> = {
  menos_de_1h: 'una demora de menos de una hora',
  de_1_a_2h: 'una demora de entre una y dos horas',
  de_2_a_4h: 'una demora de más de dos horas y menos de cuatro',
  exactamente_4h: 'una demora de cuatro horas',
  mas_de_4h: 'una demora de más de cuatro horas',
  cancelacion: '',
  causa_no_atribuible: '',
};
const ELECCION_CARTA: Readonly<Record<SituacionVuelo['eleccion'], string>> = {
  reembolso: 'Elegí el reintegro del boleto.',
  vuelo_sustituto: 'Elegí el transporte en el primer vuelo disponible.',
  fecha_posterior: 'Elegí viajar en una fecha posterior.',
  no_eligio: '',
};

/** Paráfrasis breve de cada norma, para la carta. Cada una con su fuente al final del bloque. */
const LEY: Readonly<Partial<Record<NormaId, string>>> = {
  'mx-lac47bis-v-b': 'el artículo 47 Bis, fracción V, inciso b), de la Ley de Aviación Civil dispone que, si la demora es mayor a cuatro horas, el pasajero accede además a las opciones y a la indemnización de la cancelación',
  'mx-lac47bis-vi': 'la fracción VI de ese artículo establece que, ante la cancelación atribuible a la aerolínea, el pasajero elige entre el reintegro del boleto, otro vuelo o viajar en una fecha posterior, y que con el reintegro o la fecha posterior le corresponde además una indemnización no inferior al 25 % del precio del boleto',
  'mx-lac47bis-pago': 'la fracción X del mismo artículo dispone que las indemnizaciones se pagan dentro de un máximo de diez días naturales posteriores a la reclamación',
};

function leyVA(tramo: CompensacionVuelo['tramo']): string {
  return tramo === 'de_2_a_4h'
    ? 'el artículo 47 Bis, fracción V, inciso a), de la Ley de Aviación Civil establece que, ante un retraso atribuible a la aerolínea mayor a dos horas y menor a cuatro, los descuentos para vuelos posteriores al mismo destino no podrán ser menores al 7.5 % del precio del boleto'
    : 'el artículo 47 Bis, fracción V, de la Ley de Aviación Civil establece que, ante un retraso atribuible a la aerolínea superior a una hora, la aerolínea compensa conforme a sus políticas, que incluyen como mínimo descuentos para vuelos posteriores al mismo destino, alimentos y bebidas, o ambos';
}

/** Bloque de la ley: cada artículo citado y su fuente (texto oficial cotejado por L0). */
export function bloqueLeyVuelo(c: CompensacionVuelo): string | null {
  const partes = c.normas.map(id => (id === 'mx-lac47bis-v-a' ? leyVA(c.tramo)
    // Sola, la fracción VI se nombra completa; tras el inciso b) basta «la fracción VI de ese artículo».
    : id === 'mx-lac47bis-vi' && c.normas[0] === id ? (LEY[id] ?? '').replace('la fracción VI de ese artículo', 'el artículo 47 Bis, fracción VI, de la Ley de Aviación Civil')
      : LEY[id] ?? '')).filter(Boolean);
  if (partes.length === 0) return null;
  const [primera, ...resto] = partes;
  const cuerpo = [primera, ...resto].join('; ');
  const texto = `Lo que dispone la ley: ${cuerpo}. Fuente: Ley de Aviación Civil, texto vigente en ${FUENTE_OJN_LAC}`;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El precio solo se menciona si hay una cifra que se calcula sobre él (EV-77: sin cifra, sin montos). */
export function conCifra(v: Pick<Vuelo, 'compensacion'>): boolean {
  return v.compensacion?.conceptos.some(c => c.monto !== null) ?? false;
}

function bloqueCompra(v: Vuelo): string {
  const precio = v.precioBoleto !== null && conCifra(v) ? `, con un boleto por el que pagué ${pesos(aCentavos(v.precioBoleto))}` : '';
  const ruta = v.origen.includes('no indicado') || v.destino.includes('no indicado') ? '' : ` de ${v.origen} a ${v.destino}`;
  return `El ${fechaLarga(v.fecha)} debía viajar en el vuelo ${v.numero}${ruta}${precio}.`;
}

/** Hechos por plantilla. Sin adjetivos ni acusaciones: lo que pasó y lo que informaron. */
export function hechosDePlantilla(s: SituacionVuelo, c: CompensacionVuelo | null): string {
  const paso = s.tipo === 'cancelacion' ? 'El vuelo fue cancelado.' : `El vuelo tuvo ${c ? DEMORA[c.tramo] || 'una demora' : 'una demora'}.`;
  const causa = s.causa === 'no_informada'
    ? 'La aerolínea no me informó la causa.'
    : `Me informaron que se debió a ${s.causa === 'tecnica' ? 'una falla técnica' : s.causa === 'operacion' ? 'la tripulación o la operación' : TEXTO_CAUSA[s.causa]}.`;
  return [paso, causa, ELECCION_CARTA[s.eleccion]].filter(Boolean).join(' ');
}

const SI_ATRIBUIBLE = 'si la causa les es atribuible';

/** La petición, con las cifras exactas del cálculo y «no inferior a» (07 §2). */
export function peticionVuelo(s: SituacionVuelo, c: CompensacionVuelo | null): string {
  if (!c) return 'Solicito que me informen por escrito la causa de lo ocurrido con mi vuelo y la solución que me ofrecen.';
  const que = s.tipo === 'cancelacion' ? 'la cancelación' : 'la demora';
  const pideCausa = `Solicito que me informen por escrito la causa de ${que}`;
  const indemnizacion = c.conceptos.find(x => x.tipo === 'indemnizacion_minima' && x.monto !== null);
  const descuento = c.conceptos.find(x => x.tipo === 'descuento_minimo' && x.monto !== null);
  const reintegro = c.conceptos.find(x => x.tipo === 'reintegro' && x.monto !== null);
  let pedido: string;
  switch (c.tramo) {
    case 'causa_no_atribuible':
      return `${pideCausa} y la asistencia que corresponda.`;
    case 'menos_de_1h':
      return `${pideCausa}.`;
    case 'de_1_a_2h':
      pedido = 'la compensación que establecen sus políticas conforme al artículo 47 Bis de la Ley de Aviación Civil: descuentos para vuelos posteriores al mismo destino, alimentos y bebidas, o ambos';
      break;
    case 'exactamente_4h':
      pedido = 'la compensación que corresponda conforme al artículo 47 Bis de la Ley de Aviación Civil';
      break;
    default:
      if (descuento?.monto != null) {
        pedido = `un descuento para un vuelo posterior al mismo destino no inferior a ${pesos(aCentavos(descuento.monto))}, que es el 7.5 % del precio de mi boleto`;
      } else if (indemnizacion?.monto != null) {
        const primero = reintegro?.monto != null
          ? `el reintegro de ${pesos(aCentavos(reintegro.monto))}`
          : 'el transporte en una fecha posterior que me convenga';
        pedido = `${primero} y la indemnización que establece la ley, no inferior a ${pesos(aCentavos(indemnizacion.monto))}, dentro de los diez días naturales que fija el artículo 47 Bis para pagarla; la respuesta que pido abajo no cambia ese plazo`;
      } else {
        pedido = 'el transporte en el primer vuelo disponible y la asistencia que establece la ley: comunicaciones, alimentos y, si hace falta, hospedaje y traslados';
      }
  }
  return c.condicionada
    ? `${pideCausa} y, ${SI_ATRIBUIBLE}, ${pedido}.`
    : `Por lo anterior, solicito ${pedido}.`;
}

export function asuntoVuelo(v: Vuelo, s: SituacionVuelo): string {
  return `Reclamo por ${s.tipo === 'cancelacion' ? 'cancelación' : 'retraso'} del vuelo ${v.numero}`.slice(0, 120);
}

/** Carta completa por plantilla; `parrafoFalla` puede venir del Redactor si ya pasó los filtros. */
export function cartaVuelo(e: {
  vuelo: Vuelo; hoy: Fecha; version: number; parrafoFalla?: string | null;
}): Carta {
  const { vuelo, hoy, version } = e;
  const s = vuelo.situacion;
  if (!s) throw new Error('cartaVuelo: falta la situación del vuelo');
  const c = vuelo.compensacion;
  return {
    asunto: asuntoVuelo(vuelo, s),
    destinatario: vuelo.aerolinea.slice(0, 160),
    bloqueCompra: bloqueCompra(vuelo).slice(0, 400),
    bloqueLey: c ? bloqueLeyVuelo(c) : null,
    parrafoFalla: (e.parrafoFalla ?? hechosDePlantilla(s, c)).slice(0, 500),
    parrafoPeticion: peticionVuelo(s, c).slice(0, 400),
    plazoRespuestaDiasHabiles: 5,
    normasCitadas: c ? [...c.normas] : [],
    version,
    fecha: hoy,
    origen: e.parrafoFalla ? 'redactor' : 'plantilla',
  };
}

/** Acepta el párrafo del Redactor solo si no trae montos, artículos, fechas ajenas ni datos de más. */
export function parrafoRedactorSeguro(texto: string | null | undefined, hechos: Hechos): string | null {
  const limpio = texto?.trim().replace(/\s+/g, ' ');
  if (!limpio || limpio.length < 20 || limpio.length > 500) return null;
  if (/\$|\d+\s*%|art[íi]culo|ley\b|producto|compr[ée]/i.test(limpio)) return null;
  return revisarTextoLibre(limpio, hechos, [], fechasPermitidas(hechos)).length === 0 ? limpio : null;
}

const problema = (tipo: ProblemaCarta['tipo'], detalle: string, fragmento: string | null = null): ProblemaCarta =>
  ({ tipo, detalle: detalle.slice(0, 240), fragmento: fragmento?.slice(0, 240) ?? null, origen: 'codigo' });

/**
 * Revisor por código (07 §4): la cifra de la carta es exactamente la calculada (EV-79), el vuelo y
 * la fecha coinciden con el pase, la carta dice «no inferior a», cita solo normas del cálculo con su
 * fuente y, con causa no informada, pide la compensación solo si la causa es atribuible.
 */
export function validarCartaVuelo(caso: Pick<Caso, 'carta' | 'vuelo' | 'hechos'>): ProblemaCarta[] {
  const { carta, vuelo, hechos } = caso;
  if (!carta || !vuelo) return [problema('dato_incorrecto', 'Falta la carta o los datos del vuelo.')];
  const texto = textoCarta(carta);
  const c = vuelo.compensacion;
  const fallas: ProblemaCarta[] = [];

  const permitidos = new Set<string>();
  if (vuelo.precioBoleto !== null) permitidos.add(pesos(aCentavos(vuelo.precioBoleto)));
  c?.conceptos.forEach(x => {
    if (x.monto !== null) permitidos.add(pesos(aCentavos(x.monto)));
    if (x.base !== null) permitidos.add(pesos(aCentavos(x.base)));
  });
  for (const monto of texto.match(/\$\s?[\d,]+(?:\.\d+)?/g) ?? []) {
    if (!permitidos.has(monto.replace(/\s/g, ''))) {
      fallas.push(problema('dato_incorrecto', `La cifra ${monto} no coincide con el cálculo.`, monto));
    }
  }
  const conMonto = c?.conceptos.filter(x => x.monto !== null && x.tipo !== 'reintegro') ?? [];
  for (const x of conMonto) {
    const cifra = pesos(aCentavos(x.monto!));
    if (!texto.includes(`no inferior a ${cifra}`)) {
      fallas.push(problema('dato_incorrecto', `La carta debe pedir «no inferior a ${cifra}», la cifra calculada.`));
    }
  }
  if (!carta.bloqueCompra.includes(vuelo.numero) || !carta.bloqueCompra.includes(fechaLarga(vuelo.fecha))) {
    fallas.push(problema('dato_contradictorio', 'El vuelo o la fecha no coinciden con el pase de abordar.', carta.bloqueCompra));
  }
  const normas = new Set<NormaId>(c?.normas ?? []);
  carta.normasCitadas.forEach(id => {
    if (!normas.has(id) || !id.startsWith('mx-lac')) fallas.push(problema('cita_no_respaldada', `La carta cita ${id}, que no está en el cálculo.`));
  });
  if (carta.normasCitadas.length > 0 && !carta.bloqueLey?.includes(FUENTE_OJN_LAC)) {
    fallas.push(problema('cita_no_respaldada', 'Cada artículo citado lleva su fuente.'));
  }
  if (c?.condicionada && conMonto.length > 0 && !carta.parrafoPeticion.includes(SI_ATRIBUIBLE)) {
    fallas.push(problema('peticion_confusa', 'Sin causa informada, la compensación se pide solo si la causa es atribuible.'));
  }
  if (/te deben|en efectivo/i.test(texto) && c?.conceptos.some(x => x.tipo === 'descuento_minimo')) {
    fallas.push(problema('dato_incorrecto', 'El 7.5 % es un descuento para un vuelo posterior, no dinero.'));
  }
  if (hechos && carta.origen === 'redactor' && parrafoRedactorSeguro(carta.parrafoFalla, hechos) === null) {
    fallas.push(problema('dato_incorrecto', 'El párrafo de los hechos no pasó los filtros.', carta.parrafoFalla));
  }
  return fallas;
}
