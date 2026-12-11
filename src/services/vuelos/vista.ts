// Cómo se muestra una compensación (07 §6, R12). Puro: lo usan la tarjeta, la carta y el correo.
// Deriva de los campos del contrato (tramo, normas, conceptos, condicionada) lo que el núcleo
// calcula como extensión local: naturaleza, fundamentos con fuente y textos prudentes.
import type { CausaVuelo, CompensacionVuelo, EleccionVuelo, NormaId } from '@/contracts';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';
import { TEXTO_CAUSA } from './datos';

export const PODRIAS = 'Podrías tener derecho a al menos';
export const CONDICION = 'Si la causa es de la aerolínea';

export type FundamentoVista = { id: NormaId; titulo: string; cita: string; fuenteUrl: string };
export type CifraVista = {
  /** «Podrías tener derecho a al menos» o, condicionada, «Si la causa es de la aerolínea, podrías…». */
  etiqueta: string;
  monto: string;
  centavos: number;
  /** El 7,5 % es un descuento para un vuelo posterior, nunca dinero (07 §2). */
  naturaleza: 'dinero' | 'descuento_vuelo_posterior';
  complemento: string;
  formula: string;
};
export type VistaCompensacion = {
  cifra: CifraVista | null;
  /** Sin cifra: por qué, en una o dos frases. */
  explicacion: string | null;
  /** Lo que también corresponde, sin monto (reintegro, transporte, asistencia). */
  ademas: string[];
  /** Recuadro ámbar de la condición; null cuando no hay derecho que condicionar. */
  condicion: string | null;
  condicionada: boolean;
  fundamentos: FundamentoVista[];
};

/** «$1,749.00»: separador de miles con coma y punto decimal, como en México. */
export function pesos(centavos: number): string {
  const entero = Math.trunc(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${entero}.${String(Math.abs(centavos % 100)).padStart(2, '0')}`;
}
export const aCentavos = (monto: number) => Math.round(monto * 100);

/** «Art. 47 Bis, fracción VI, Ley de Aviación Civil.» */
export function tituloNorma(id: NormaId): string {
  const n = NORMAS_VUELOS_MX.find(x => x.id === id);
  if (!n) return id;
  const articulo = n.articulo.replace(/^artículo/, 'Art.');
  return `${articulo}, ${n.ley}`;
}

export function fundamentosDe(normas: readonly NormaId[]): FundamentoVista[] {
  return normas.flatMap(id => {
    const n = NORMAS_VUELOS_MX.find(x => x.id === id);
    return n ? [{ id, titulo: tituloNorma(id), cita: n.cita, fuenteUrl: n.fuenteUrl }] : [];
  });
}

const EXPLICACION: Partial<Record<CompensacionVuelo['tramo'], string>> = {
  causa_no_atribuible: 'La ley fija compensaciones cuando la causa es de la aerolínea. Tu carta pide que te informen la causa por escrito y la asistencia que corresponda.',
  menos_de_1h: 'La ley fija compensaciones desde una hora de retraso. Tu carta pide que te informen la causa por escrito.',
  de_1_a_2h: `${PODRIAS} la compensación de la política de la aerolínea: descuentos para vuelos posteriores al mismo destino, alimentos y bebidas, o ambos. La ley no fija una cifra para esta demora.`,
  exactamente_4h: 'Tu demora fue de 4 horas exactas. La ley fija reglas para «menos de cuatro» y «más de cuatro» horas, y este caso queda en el borde: no calculamos una cifra. Tu carta pide la compensación que corresponda conforme al artículo 47 Bis.',
};

function complemento(tipo: 'indemnizacion_minima' | 'descuento_minimo', eleccion: EleccionVuelo | null, base: number | null): string {
  if (tipo === 'descuento_minimo') return 'de descuento para un vuelo posterior al mismo destino. Es un descuento, no dinero en efectivo.';
  if (eleccion === 'reembolso') return `de indemnización, además del reintegro de tu boleto${base !== null ? ` (${pesos(aCentavos(base))})` : ''}.`;
  return 'de indemnización, además de viajar en la fecha que te convenga.';
}

function condicionDe(c: CompensacionVuelo, causa: CausaVuelo | null): string | null {
  if (c.tramo === 'causa_no_atribuible' || c.tramo === 'menos_de_1h') return null;
  if (c.condicionada || causa === 'no_informada') {
    return 'Aplica si la causa es de la aerolínea. No te informaron la causa: tu carta la pide por escrito y pide la compensación solo si la causa le es atribuible.';
  }
  const dicho = causa ? ` Nos dijiste: ${TEXTO_CAUSA[causa]}.` : '';
  return `Aplica si la causa es de la aerolínea.${dicho} Si alegan clima u otra causa ajena, puede no aplicar.`;
}

/**
 * Vista de una compensación ya calculada. Con causa no informada la cifra es una simulación
 * condicionada (R12): la etiqueta y la fórmula empiezan con «Si la causa es de la aerolínea».
 */
export function vistaCompensacion(c: CompensacionVuelo, situacion: { causa: CausaVuelo | null; eleccion: EleccionVuelo | null }): VistaCompensacion {
  const principal = c.conceptos.find(x => (x.tipo === 'indemnizacion_minima' || x.tipo === 'descuento_minimo') && x.monto !== null);
  const condicionada = c.condicionada;
  let cifra: CifraVista | null = null;
  if (principal && principal.monto !== null && (principal.tipo === 'indemnizacion_minima' || principal.tipo === 'descuento_minimo')) {
    const centavos = aCentavos(principal.monto);
    const base = principal.base;
    const porcentaje = principal.porcentaje === 7.5 ? '7,5' : String(principal.porcentaje);
    const formula = `${porcentaje} % × ${pesos(aCentavos(base ?? 0))} = ${pesos(centavos)}`;
    cifra = {
      etiqueta: condicionada ? `${CONDICION}, podrías tener derecho a al menos` : PODRIAS,
      monto: pesos(centavos), centavos,
      naturaleza: principal.tipo === 'descuento_minimo' ? 'descuento_vuelo_posterior' : 'dinero',
      complemento: complemento(principal.tipo, situacion.eleccion, base),
      formula: condicionada ? `${CONDICION}: ${formula}` : formula,
    };
  }
  const ademas = c.conceptos.filter(x => x !== principal && x.tipo !== 'reintegro').map(x => x.texto);
  const sinCifra = cifra === null;
  return {
    cifra,
    explicacion: sinCifra ? (EXPLICACION[c.tramo] ?? null) : null,
    ademas: sinCifra && c.tramo === 'de_1_a_2h' ? [] : ademas,
    condicion: condicionDe(c, situacion.causa),
    condicionada,
    fundamentos: fundamentosDe(c.normas),
  };
}
