// Qué normas admite cada escenario y el análisis determinista de respaldo del agente Derechos.
// Fuente: docs/spec/04-base-legal.md §2 («Escenarios») y §4.
import type { AnalisisDerecho, AnalisisPorReglas, Escenario, Hechos, Norma, NormaId, Pais, Peticion } from '@/contracts';
import { BASE_MX } from './base.mx';
import { REGLA_DE_PAIS, plazo } from './plazo';

/** Normas verificadas de un país. Chile no está construido: devuelve una lista vacía. */
export function normasDe(pais: Pais): Norma[] {
  return pais === 'MX' ? [...BASE_MX] : [];
}

export function normaPorId(id: NormaId): Norma | null {
  return BASE_MX.find(n => n.id === id) ?? null;
}

/** Las normas de una lista de ids, en ese orden. Ignora los ids que no están en la base. */
export function normasPorId(ids: readonly NormaId[]): Norma[] {
  return ids.map(normaPorId).filter((n): n is Norma => n !== null);
}

/**
 * Normas que se pueden citar en un caso: las del país que admiten el escenario, con sus condiciones.
 * - `mx-art77` solo si consta que el producto se ofreció con garantía.
 * - `mx-art7` solo si el producto es distinto de lo ofrecido.
 * `fuera_de_alcance` no admite ninguna.
 */
export function normasPermitidas(hechos: Pick<Hechos, 'pais' | 'problema' | 'ofrecidoConGarantia'>, escenario: Escenario): Norma[] {
  if (escenario === 'fuera_de_alcance') return [];
  return normasDe(hechos.pais).filter(n => {
    if (!n.escenarios.includes(escenario)) return false;
    if (n.requiere === 'garantia_ofrecida' && hechos.ofrecidoConGarantia !== true) return false;
    if (n.id === 'mx-art7' && hechos.problema !== 'distinto_a_lo_ofrecido') return false;
    return true;
  });
}

/** Motivo por el que una norma no se puede citar en este caso, o null si se puede. */
export function motivoNoPermitida(id: NormaId, hechos: Pick<Hechos, 'pais' | 'problema' | 'ofrecidoConGarantia'>, escenario: Escenario): string | null {
  const n = normaPorId(id);
  if (!n || n.pais !== hechos.pais) return `La norma ${id} no pertenece a la base de ${hechos.pais}`;
  if (normasPermitidas(hechos, escenario).some(p => p.id === id)) return null;
  if (escenario === 'fuera_de_alcance') return 'Un caso fuera de alcance no cita normas';
  if (!n.escenarios.includes(escenario)) return `La norma ${id} no se admite en el escenario ${escenario}`;
  if (n.requiere === 'garantia_ofrecida') return `La norma ${id} exige que conste que el producto se ofreció con garantía`;
  return `La norma ${id} no corresponde a este caso`;
}

// Textos de la tabla de escenarios de 04-base-legal.md. Nunca se dice que la persona perdió sus derechos.
const EXPLICACION = {
  dentro_de_plazo: 'Estás dentro de los dos meses que da la ley para pedir cambio o devolución directamente.',
  revisar_garantia:
    'Ya pasaron los dos meses para la reclamación directa del artículo 92. No podemos determinar tu situación sin revisar tu garantía: ' +
    'la tienda o el fabricante pueden cubrirte por más tiempo. La carta pide que la hagan efectiva.',
} as const;

export const ADVERTENCIA_RECEPCION_SUPUESTA =
  'No sabemos qué día recibiste el producto: contamos el plazo desde la fecha del ticket.';

function sinRepetir(lista: Peticion[]): Peticion[] {
  return [...new Set(lista)];
}

/**
 * Análisis por reglas fijas (México). No detecta `fuera_de_alcance`: eso solo lo decide el agente.
 * - Dentro de los dos meses: arts. 82, 92 y 93.
 * - Después: art. 82 y art. 79 (y art. 77 si consta la garantía), sin fecha límite.
 */
export const analisisPorReglas: AnalisisPorReglas = (hechos, hoy) => {
  if (hechos.pais !== 'MX') throw new Error(`analisisPorReglas: el país ${hechos.pais} no está construido`);
  const peticion = hechos.peticion ?? 'cambio';
  const r = plazo(
    { regla: REGLA_DE_PAIS.MX, fechaRecepcion: hechos.fechaRecepcion, fechaComprobante: hechos.fechaCompra, peticion },
    hoy,
  );
  const escenario: Escenario = r.vencido ? 'revisar_garantia' : 'dentro_de_plazo';
  const permitidas = new Set(normasPermitidas(hechos, escenario).map(n => n.id));
  const candidatasApoyo: NormaId[] = escenario === 'dentro_de_plazo'
    ? ['mx-art92', 'mx-art93', 'mx-art7']
    : ['mx-art79', 'mx-art77', 'mx-art7'];
  const advertencias = hechos.fechaRecepcionSupuesta ? [ADVERTENCIA_RECEPCION_SUPUESTA] : [];

  const analisis: AnalisisDerecho = {
    escenario,
    motivoFueraDeAlcance: null,
    normaPrincipal: 'mx-art82',
    normasApoyo: candidatasApoyo.filter(id => permitidas.has(id)).slice(0, 3),
    fechaLimite: r.vencido ? null : r.fechaLimite,
    diasRestantes: r.vencido ? null : r.diasRestantes,
    opciones: escenario === 'dentro_de_plazo'
      ? sinRepetir(['cambio', 'devolucion_dinero', peticion])
      : sinRepetir(['reparacion', 'cambio', 'devolucion_dinero']),
    peticionRecomendada: peticion,
    explicacionSimple: EXPLICACION[escenario],
    advertencias,
    origen: 'reglas',
  };
  return analisis;
};
