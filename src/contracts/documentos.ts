// Contratos v2. Fuentes: docs/spec/v2/01, 06, 07 y 08.
import { z } from 'zod';
import { Moneda, NormaId, Pais } from './comunes';

export const TipoDocumento = z.enum(['boleta', 'suscripcion', 'pase_abordar', 'estado_cuenta', 'otro']);
export type TipoDocumento = z.infer<typeof TipoDocumento>;

/**
 * Rastro del clasificador rápido (Jev): solo datos estructurados, nunca texto de un tercero. Lo fija el código
 * después de consultar a Jev; el modelo que clasifica nunca lo ve ni lo escribe. El texto del tablero se arma en
 * src/services/entradas/procesar.ts.
 */
export const RastroRapido = z.object({
  decision: z.enum(['usado', 'duda', 'duda_pais', 'otro', 'error', 'tiempo', 'invalida']),
  tipo: TipoDocumento.optional(),
  confianza: z.number().min(0).max(1).optional(),
  pais: Pais.optional(),
  confianzaPais: z.number().min(0).max(1).optional(),
  ms: z.number().int().nonnegative(),
});
export type RastroRapido = z.infer<typeof RastroRapido>;

export const Clasificacion = z.object({
  tipo: TipoDocumento,
  confianza: z.number().min(0).max(1),
  pais: Pais.nullable(),
  paisOrigen: z.enum(['documento', 'zona_horaria', 'supuesto']),
  senales: z.array(z.string().max(80)).max(4),
  resumen: z.string().max(120),
  /** Opcional: ausente en todo lo guardado antes y cuando el clasificador rápido está apagado. */
  rapido: RastroRapido.optional(),
});
export type Clasificacion = z.infer<typeof Clasificacion>;

export const PlazoId = z.enum(['retracto', 'reclamo_directo', 'garantia_legal', 'garantia_ofrecida']);
export type PlazoId = z.infer<typeof PlazoId>;
export const Certeza = z.enum(['confirmada', 'estimada', 'minimo_legal']);
export type Certeza = z.infer<typeof Certeza>;
export const BaseFecha = z.enum(['entrega', 'firma', 'compra']);
export type BaseFecha = z.infer<typeof BaseFecha>;
export const EstadoPlazo = z.enum(['vigente', 'por_vencer', 'vencido', 'pudo_terminar', 'no_aplica', 'falta_dato']);
export type EstadoPlazo = z.infer<typeof EstadoPlazo>;

export const Plazo = z.object({
  id: PlazoId,
  titulo: z.string().max(60),
  vence: z.iso.date().nullable(),
  desde: z.iso.date().nullable(),
  baseUsada: z.enum(['entrega', 'compra']),
  certeza: Certeza,
  base: BaseFecha.nullable(),
  estado: EstadoPlazo,
  diasRestantes: z.number().int().nullable(),
  norma: NormaId,
  supuestos: z.array(z.string().max(160)).max(3),
  avisoEl: z.iso.datetime().nullable(),
  diasHabilesSinFeriados: z.boolean().default(false),
  accionDisponible: z.boolean().default(false),
  textoFecha: z.string().max(300).nullable().default(null),
  pregunta: z.string().max(200).nullable().default(null),
  cita: z.string().max(300).default(''),
  fuenteUrl: z.url().nullable().default(null),
});
export type Plazo = z.infer<typeof Plazo>;

export const PasoGeneral = z.object({
  texto: z.string(), norma: NormaId.nullable(), cita: z.string().nullable(), fuenteUrl: z.url().nullable(),
});
export type PasoGeneral = z.infer<typeof PasoGeneral>;
export const ErrorEntradaPlazos = z.object({
  codigo: z.enum(['PAIS_NO_VALIDO', 'FECHA_INVALIDA', 'FECHA_FUTURA', 'DATO_INVALIDO']),
  campo: z.enum(['pais', 'fechaCompra', 'fechaEntrega', 'fechaFirma', 'garantiaMeses']),
  mensaje: z.string(),
});
export type ErrorEntradaPlazos = z.infer<typeof ErrorEntradaPlazos>;
export const ResultadoPlazos = z.object({
  pais: Pais.nullable(), fechasCalculadas: z.boolean(), plazos: z.array(Plazo).max(4),
  pasos: z.array(PasoGeneral), error: ErrorEntradaPlazos.nullable(),
  fechasDescartadas: z.array(z.enum(['fechaEntrega', 'fechaFirma'])).max(2),
});
export type ResultadoPlazos = z.infer<typeof ResultadoPlazos>;

export const CausaVuelo = z.enum(['tecnica', 'operacion', 'no_informada', 'clima', 'autoridad']);
export type CausaVuelo = z.infer<typeof CausaVuelo>;
export const EleccionVuelo = z.enum(['reembolso', 'vuelo_sustituto', 'fecha_posterior', 'no_eligio']);
export type EleccionVuelo = z.infer<typeof EleccionVuelo>;

export const PRECIO_BOLETO_MINIMO = 1;
export const PRECIO_BOLETO_MAXIMO = 1_000_000;
export const PrecioBoleto = z.number().min(PRECIO_BOLETO_MINIMO).max(PRECIO_BOLETO_MAXIMO);

export const SituacionVuelo = z.object({
  tipo: z.enum(['retraso', 'cancelacion']),
  minutosRetraso: z.number().int().nonnegative().nullable(),
  causa: CausaVuelo,
  eleccion: EleccionVuelo,
  precioBoleto: PrecioBoleto,
  parteNoRealizada: z.number().positive().nullable(),
  /**
   * De dónde salió `minutosRetraso` y si es exacta o una cota («más de 4 horas» es estrictamente mayor que 240).
   * Opcional: los casos guardados antes no lo traen y se leen como una cifra exacta.
   */
  duracionRetraso: z.object({ origen: z.enum(['respuesta', 'relato']), cota: z.enum(['exacta', 'mas_de', 'menos_de']) }).nullable().optional(),
});
export type SituacionVuelo = z.infer<typeof SituacionVuelo>;
export type DuracionRetraso = NonNullable<SituacionVuelo['duracionRetraso']>;

export const ConceptoCompensacion = z.object({
  tipo: z.enum(['descuento_minimo', 'indemnizacion_minima', 'reintegro', 'asistencia']),
  porcentaje: z.number().nullable(),
  monto: z.number().nullable(),
  base: z.number().positive().nullable().default(null),
  texto: z.string().max(200),
});
export type ConceptoCompensacion = z.infer<typeof ConceptoCompensacion>;

export const CompensacionVuelo = z.object({
  tramo: z.enum(['menos_de_1h', 'de_1_a_2h', 'de_2_a_4h', 'exactamente_4h', 'mas_de_4h', 'cancelacion', 'causa_no_atribuible']),
  normas: z.array(NormaId).min(1).max(3),
  conceptos: z.array(ConceptoCompensacion).max(4),
  formula: z.string().max(120),
  avisos: z.array(z.string().max(200)).max(3),
  condicionada: z.boolean().default(false),
});
export type CompensacionVuelo = z.infer<typeof CompensacionVuelo>;

export const Vuelo = z.object({
  aerolinea: z.string().max(80),
  numero: z.string().max(10),
  fecha: z.iso.date(),
  origen: z.string().max(60),
  destino: z.string().max(60),
  precioBoleto: PrecioBoleto.nullable(),
  precioOrigen: z.enum(['documento', 'persona']).nullable(),
  situacion: SituacionVuelo.nullable(),
  compensacion: CompensacionVuelo.nullable(),
});
export type Vuelo = z.infer<typeof Vuelo>;

export const Movimiento = z.object({
  n: z.number().int(),
  fecha: z.iso.date(),
  comercio: z.string().max(80),
  comercioNormalizado: z.string().max(80),
  monto: z.number(),
  moneda: Moneda,
  fechaCorte: z.iso.date().optional(),
});
export type Movimiento = z.infer<typeof Movimiento>;

/** Only transaction rows: never account, balance, credit limit or holder data. */
export const LecturaMovimientos = z.object({
  legible: z.boolean(),
  movimientos: z.array(Movimiento.extend({
    n: z.number().int().min(1).max(40),
    monto: z.number().min(-1e8).max(1e8),
  }).strict()).max(40),
  fechaCorte: z.iso.date().nullable(),
  /** The document does not show the year: the rows' year was set by code, not read (see the reader). */
  anioSupuesto: z.literal(true).optional(),
}).strict();
export type LecturaMovimientos = z.infer<typeof LecturaMovimientos>;

export const Anomalia = z.object({
  tipo: z.enum(['duplicado', 'recurrente', 'senalado']),
  movimientos: z.array(z.number().int()).min(1),
  texto: z.string().max(160),
  confianza: z.enum(['alta', 'media']),
});
export type Anomalia = z.infer<typeof Anomalia>;

export const Cobro = z.object({
  movimientos: z.array(Movimiento).max(40),
  anomalias: z.array(Anomalia).max(5),
  senalados: z.array(z.number().int()).min(1).max(5),
  via: z.enum(['comercio', 'banco']),
  viaOrigen: z.enum(['relato', 'persona', 'por_defecto']),
  montoReclamado: z.number().positive(),
  limite: z.iso.date().nullable(),
  fechaCorte: z.iso.date().optional(),
  /** The statement shows no year: dates go without year in the letter and the deadline is an estimate. */
  anioSupuesto: z.literal(true).optional(),
}).superRefine((cobro, ctx) => {
  const filas = new Map(cobro.movimientos.map(m => [m.n, m]));
  if (filas.size !== cobro.movimientos.length) {
    ctx.addIssue({ code: 'custom', path: ['movimientos'], message: 'Las posiciones deben ser únicas' });
  }
  if (new Set(cobro.senalados).size !== cobro.senalados.length) {
    ctx.addIssue({ code: 'custom', path: ['senalados'], message: 'Un cobro se reclama una sola vez' });
  }
  const seleccion = cobro.senalados.map(n => filas.get(n));
  if (seleccion.some(m => !m || m.monto <= 0)) {
    ctx.addIssue({ code: 'custom', path: ['senalados'], message: 'Solo se pueden señalar cargos presentes y positivos' });
  }
  const centavos = seleccion.reduce((suma, m) => suma + Math.round((m?.monto ?? 0) * 100), 0);
  if (centavos !== Math.round(cobro.montoReclamado * 100)) {
    ctx.addIssue({ code: 'custom', path: ['montoReclamado'], message: 'El monto debe ser la suma de las filas señaladas' });
  }
  cobro.anomalias.forEach((a, i) => {
    if (a.movimientos.some(n => !filas.has(n))) {
      ctx.addIssue({ code: 'custom', path: ['anomalias', i, 'movimientos'], message: 'La anomalía debe referir a filas presentes' });
    }
  });
});
export type Cobro = z.infer<typeof Cobro>;
