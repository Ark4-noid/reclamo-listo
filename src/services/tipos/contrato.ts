// R16: contrato del integrador. Un módulo no cierra corridas ni envía correo por su cuenta.
import type { Agentes } from '@/agents/tipos';
import type {
  AgregadoPlazos, Audio, Carta, Caso, Contexto, Escalamiento, EventoNuevo, Fecha, Imagen, ProblemaCarta,
  PlazoRespuestaCarta, RespuestaEmpresa, RespuestasDatos, ResumenCaso, TipoCaso,
} from '@/contracts';

export type DatoFaltante = { campo: keyof RespuestasDatos; pregunta: string };
export interface DatosTipo {
  tipo: TipoCaso;
  datosFaltantes(caso: Caso): DatoFaltante[];
}

export type CambiosCorrida = Partial<Pick<Caso, 'pais' | 'relato' | 'boleta' | 'hechos' | 'derecho' | 'normas'
  | 'canal' | 'carta' | 'revision' | 'escalamiento' | 'plazos' | 'clasificacion' | 'vuelo' | 'cobro'>> & { tipo?: 'retracto' };
export type ResultadoTipo = {
  estado: 'listo_para_aprobar' | 'plazos_guardados'; cambios: CambiosCorrida;
  plazos?: { agregado: AgregadoPlazos; proximoAviso: Date | null };
};
export type TiemposEtapa = { tope: number; reserva: number };
type Ligado<F> = F extends (entrada: infer E, contexto: Contexto) => Promise<infer R> ? (entrada: E) => Promise<R> : never;
export type AgentesModulo = { [K in keyof Agentes]: Ligado<NonNullable<Agentes[K]>> };
export type EventoProgreso = Extract<EventoNuevo, { tipo: `agente.${string}` }>;

/** Presupuesto y persistencia terminal siguen bajo control del orquestador común. */
export interface ContextoTipo {
  hoy: Fecha;
  signal: AbortSignal;
  emitir(evento: EventoProgreso): Promise<void>;
  agentes: AgentesModulo;
  modulo: Readonly<ModuloTipo>;
  insumos: { imagen: Imagen | null; audio: Audio | null; plazosGuardados: AgregadoPlazos | null; transcripcionRecuperada(): string | null };
  /** Solo el audio del caso/runId vigente, con la comprobación dentro del integrador. */
  descartarAudio(): Promise<void>;
  seguir(): void;
  restante(): number;
  guardarParcial(cambios: CambiosCorrida): void;
  llamar<T>(etapa: string, tiempos: TiemposEtapa, agente: (equipo: AgentesModulo) => Promise<T>): Promise<T>;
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
  /** Pure, synchronous and idempotent: f(f(text)) === f(text). Runs before persistence and
   * transcription consumers; output is capped at 4000 characters. No hook preserves the text. */
  sanearTextoPersona?(texto: string): string;
  /** Requested reply time, frozen in the letter at close. Defaults to five business days. */
  plazoRespuesta?: PlazoRespuestaCarta;
  /** Defaults to true. False deletes the source image in the atomic run close, including errors. */
  conservaImagen?: boolean;
  /** Defaults to true. False prevents the messenger from reading or attaching the source image. */
  adjuntaImagen?: boolean;
  procesar(caso: Caso, contexto: ContextoTipo): Promise<ResultadoTipo>;
  validarCarta(caso: Caso, hoy: Fecha): ProblemaCarta[];
  cartaDePlantilla(caso: Caso, entrada: EntradaPlantillaTipo): Carta;
  documento(caso: Caso, carta: Carta): DocumentoTipo;
  avisos(caso: Caso, entrada: EntradaAvisosTipo): PlanAvisosTipo;
  resumen(caso: Caso, urlBase: string): ResumenCaso;
  /** `hoy`: la fecha en que salió la carta (al procesar, la del día). `respuesta`: por qué se escala. */
  escalamiento(caso: Caso, hoy: Fecha, respuesta?: RespuestaEmpresa): Escalamiento;
}
