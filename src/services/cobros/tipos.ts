import type { Anomalia, Certeza, Cobro, Fecha, Movimiento, NormaId, Pais } from '@/contracts';

/** Local boundary: the shared contract still expresses money in major units. */
export interface MovimientoCentavos extends Omit<Movimiento, 'monto'> {
  montoCentavos: number;
  ultimosCuatro?: string;
}
export interface SenalCobro {
  comercio?: string;
  montoCentavos?: number;
}
export interface EntradaDeteccionCobros {
  movimientos: readonly MovimientoCentavos[];
  senal?: SenalCobro;
  senalados?: readonly number[];
  ultimosCuatro?: string;
}
export interface ErrorCobro {
  codigo: string;
  campo: string;
  mensaje: string;
  seRecupera: true;
  movimientos?: MovimientoCentavos[];
}
export interface DeteccionCobros {
  movimientos: MovimientoCentavos[];
  anomalias: Anomalia[];
  senalados: number[];
  montoReclamadoCentavos: number;
  requiereSeleccion: boolean;
  pregunta: string | null;
}
export type ResultadoDeteccionCobros =
  | { deteccion: DeteccionCobros; error: null }
  | { deteccion: null; error: ErrorCobro };

export const RECONOCE_COMERCIO = { si: true, no: true, no_seguro: true } as const;
export interface EntradaViaCobro {
  reconoceComercio: keyof typeof RECONOCE_COMERCIO;
  origen?: Exclude<Cobro['viaOrigen'], 'por_defecto'>;
}
export interface ViaCobro {
  via: Cobro['via'];
  viaOrigen: Cobro['viaOrigen'];
  texto: string;
}
export type ResultadoViaCobro =
  | { resultado: ViaCobro; error: null }
  | { resultado: null; error: ErrorCobro };

export const TIPO_OPERACION = { compra: true, avance: true, giro: true } as const;
export const BASE_RESTITUCION = { reclamo: true, dano_patrimonial: true } as const;
export interface EntradaPlazosCobro {
  pais: Pais;
  via: Cobro['via'];
  fechaOperacion: Fecha;
  fechaCorte?: Fecha;
  fechaConocimiento?: Fecha;
  fechaAviso?: Fecha;
  /** MX: receipt by the bank; CL: submission of the claim after the notice. */
  fechaReclamo?: Fecha;
  fechaDanoPatrimonial?: Fecha;
  fechaRespaldo?: Fecha;
  baseRestitucion?: keyof typeof BASE_RESTITUCION;
  tipoOperacion?: keyof typeof TIPO_OPERACION;
  superaUmbral?: boolean;
  operacionExtranjera?: boolean;
}
export interface NormaCobro {
  id: NormaId;
  pais: Pais;
  cita: string;
  fuenteUrl: string;
}
export interface FundamentoCobro extends NormaCobro {
  certeza: Certeza;
}
export interface ContextoPlazosCobro {
  paisesHabilitados?: readonly Pais[];
  /** Additional norms, e.g. cl-art12, supplied by the integration owner. */
  normas?: readonly NormaCobro[];
  feriadosBancarios?: readonly Fecha[];
  calendarioBancarioCompleto?: boolean;
}
export const PLAZO_COBRO = {
  aclaracion: 'aclaracion', dictamen: 'dictamen', aviso: 'aviso',
  reclamo: 'reclamo', respaldo: 'respaldo', restitucion: 'restitucion',
} as const;
export const UNIDAD_PLAZO = { corridos: 'corridos', bancarios: 'bancarios', inmediata: 'inmediata' } as const;
export const ESTADO_PLAZO = {
  vigente: 'vigente', ultimo_dia: 'ultimo_dia', vencido: 'vencido',
  pudo_terminar: 'pudo_terminar', falta_dato: 'falta_dato', urgente: 'urgente',
} as const;
export interface PlazoCobro extends FundamentoCobro {
  plazo: keyof typeof PLAZO_COBRO;
  desde: Fecha | null;
  vence: Fecha | null;
  dias: number | null;
  unidad: keyof typeof UNIDAD_PLAZO;
  estado: keyof typeof ESTADO_PLAZO;
  texto: string;
  condiciones: string[];
}
export const ESTADO_RESPALDO = {
  a_tiempo: 'a_tiempo', tardio: 'tardio', sin_respaldo: 'sin_respaldo', sin_datos: 'sin_datos',
} as const;
export interface PlazosCobro {
  pais: Pais;
  via: Cobro['via'];
  plazos: PlazoCobro[];
  fundamentos: FundamentoCobro[];
  pasos: string[];
  suspensionPago: string | null;
  operacionesDesde: Fecha | null;
  operacionIncluible: boolean | null;
  estadoRespaldo: keyof typeof ESTADO_RESPALDO;
}
export type ResultadoPlazosCobro =
  | { resultado: PlazosCobro; error: null }
  | { resultado: null; error: ErrorCobro };
