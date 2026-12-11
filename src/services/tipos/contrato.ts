// R16: contrato del integrador. Un módulo no cierra corridas ni envía correo por su cuenta.
import type { Agentes } from '@/agents/tipos';
import type {
  Carta, Caso, CierreCorrida, Contexto, Escalamiento, Fecha, ProblemaCarta,
  RespuestasDatos, ResumenCaso, TipoCaso,
} from '@/contracts';

export type DatoFaltante = { campo: keyof RespuestasDatos; pregunta: string };
export interface DatosTipo {
  tipo: TipoCaso;
  datosFaltantes(caso: Caso): DatoFaltante[];
}

export type ResultadoTipo = Exclude<CierreCorrida, { estado: 'error' }>;
export type TiemposEtapa = { tope: number; reserva: number };

/** Presupuesto y persistencia terminal siguen bajo control del orquestador común. */
export interface ContextoTipo extends Contexto {
  agentes: Agentes;
  modulo: ModuloTipo;
  seguir(): void;
  restante(): number;
  guardarParcial(cambios: Partial<Caso>): void;
  llamar<T>(etapa: string, tiempos: TiemposEtapa, agente: (c: Contexto) => Promise<T>): Promise<T>;
}

export type DocumentoTipo = {
  titulo: string;
  tituloDatos: string;
  filas: [etiqueta: string, valor: string][];
  parrafos: string[];
};
export type ContenidoAvisoTipo = { asunto: string; texto: string; html?: string };
export type EntradaAvisosTipo = {
  ahora: Date;
  enviadoEn: string;
  urlBase: string;
  segundosSeguimiento?: number;
};
export type PlanAvisosTipo = {
  programadoPara: Date;
  /** null conserva el seguimiento por página sin programar correo. */
  correo: ContenidoAvisoTipo | null;
};
export type EntradaPlantillaTipo = { hoy: Fecha; version: number; nombre: string };

export interface ModuloTipo extends DatosTipo {
  procesar(caso: Caso, contexto: ContextoTipo): Promise<ResultadoTipo>;
  validarCarta(caso: Caso, hoy: Fecha): ProblemaCarta[];
  cartaDePlantilla(caso: Caso, entrada: EntradaPlantillaTipo): Carta;
  documento(caso: Caso, carta: Carta): DocumentoTipo;
  avisos(caso: Caso, entrada: EntradaAvisosTipo): PlanAvisosTipo;
  resumen(caso: Caso, urlBase: string): ResumenCaso;
  escalamiento(caso: Caso, hoy: Fecha): Escalamiento;
}
