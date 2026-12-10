// Interfaces de servicios y del contenedor. Fuente: docs/spec/06-api-y-contratos.md, sección 4.
import type { AprobarRespuesta } from './api';
import type { Caso, NuevoCaso } from './caso';
import type { EventoCaso, EventoNuevo } from './eventos';

export type Archivo = { mime: string; bytes: Uint8Array };

export type ResultadoIniciarCorrida =
  | { resultado: 'iniciada' | 'en_curso'; runId: string }
  | { resultado: 'ya_lista' | 'sin_reintentos' };

export interface RepositorioCasos {
  crear(datos: NuevoCaso): Promise<Caso>;

  // Aplica la transición perezosa `enviado` → `toca_seguimiento` cuando ya pasó
  // `seguimiento.programadoPara` (una sola vez) y devuelve el caso ya actualizado.
  leer(id: string): Promise<Caso | null>;

  // Adquisición atómica de la corrida (SET NX con vencimiento de 150 s).
  // 'iniciada': generó runId, borró eventos previos, sumó 1 a corridas, estado → procesando.
  // 'en_curso': hay otra corrida viva; devuelve su runId.
  // 'ya_lista': el caso está en listo_para_aprobar o posterior.
  // 'sin_reintentos': el caso está en error con 3 corridas.
  // Si el caso no existe lanza ErrorReclamo('CASO_NO_EXISTE').
  iniciarCorrida(id: string): Promise<ResultadoIniciarCorrida>;

  // Escrituras de la corrida. Lanzan CorridaObsoleta si runId no es el vigente
  // o si el estado ya no es 'procesando'. Así una corrida tardía no pisa nada.
  guardarEnCorrida(id: string, runId: string, cambios: Partial<Caso>): Promise<Caso>;
  agregarEvento(id: string, runId: string, evento: EventoNuevo): Promise<void>;
  // Libera el candado si todavía es de esa corrida. No lanza si ya no lo es.
  terminarCorrida(id: string, runId: string): Promise<void>;

  // Escrituras fuera de la corrida (Mensajero, seguimiento). Validan TRANSICIONES.
  guardar(id: string, cambios: Partial<Caso>): Promise<Caso>;

  // Candado de envío (SET NX, 60 s). false si otro lo tiene.
  tomarCandadoEnvio(id: string): Promise<boolean>;
  soltarCandadoEnvio(id: string): Promise<void>;

  leerEventos(id: string, desde?: number): Promise<EventoCaso[]>;
  leerBoleta(id: string): Promise<Archivo | null>;
  leerAudio(id: string): Promise<Archivo | null>;
  borrarAudio(id: string): Promise<void>;
}

export interface ServicioTranscripcion {
  transcribir(audio: Archivo, signal?: AbortSignal): Promise<string>;
}

export type MensajeCorreo = {
  para: string;
  cc?: string;
  responderA?: string;
  asunto: string;
  texto: string;
  html?: string;
  adjuntos?: { nombre: string; mime: string; bytes: Uint8Array }[];
  programarPara?: Date;
  claveIdempotencia: string;                 // obligatoria
};

export interface ServicioCorreo {
  // Único punto por donde sale correo. Si `para` o `cc` no están en
  // DEMO_INBOX ∪ ALLOWED_RECIPIENTS, lanza ErrorReclamo('DESTINO_NO_PERMITIDO').
  enviar(msg: MensajeCorreo): Promise<{ id: string }>;
  cancelar(id: string): Promise<void>;         // correos programados
}

export interface ServicioPdf {
  generar(caso: Caso): Promise<Uint8Array>;    // determinista: mismo caso, mismos bytes
}

export type AccionLimitada = 'crear' | 'procesar' | 'aprobar';

export interface ServicioLimites {
  permitir(ip: string, accion: AccionLimitada): Promise<boolean>;
}

export interface Servicios {
  casos: RepositorioCasos;
  transcripcion: ServicioTranscripcion;
  correo: ServicioCorreo;
  pdf: ServicioPdf;
  limites: ServicioLimites;
  ahora(): Date;
}

// Paquete 1
export type ProcesarCaso = (casoId: string, runId: string, deps: Servicios) => Promise<void>;

// Paquete 3. Lanzan ErrorReclamo con el código de la ruta (ESTADO_INVALIDO, ENVIO_EN_CURSO,
// CARTA_NO_VALIDA con `problemas`, CORREO_FALLO, CASO_NO_EXISTE).
export type AprobarYEnviar = (
  casoId: string, cartaVersion: number, deps: Servicios,
) => Promise<AprobarRespuesta>;

export type ResponderSeguimiento = (
  casoId: string, respuesta: 'resuelto' | 'sin_respuesta', deps: Servicios,
) => Promise<Caso>;

// Lo que devuelve lib/container.ts (dueño: el integrador)
export interface Contenedor {
  servicios: Servicios;
  procesarCaso: ProcesarCaso;
  aprobarYEnviar: AprobarYEnviar;
  responderSeguimiento: ResponderSeguimiento;
}
export type ObtenerContenedor = () => Contenedor;
