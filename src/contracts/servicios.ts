// Interfaces de servicios y del contenedor. Fuente: docs/spec/06-api-y-contratos.md, sección 4.
import type { AprobarRespuesta } from './api';
import type { Caso, ErrorCaso, NuevoCaso, Persona } from './caso';
import type { EventoCaso, EventoNuevo } from './eventos';
import type { Fecha, ProblemaCarta } from './agentes';
import type { Imagen } from './agentes';
import type { Clasificacion } from './documentos';
import type { CompletarDatosPeticion } from './datos';
import type { RepositorioIndiceCorreo } from './indiceCorreo';
import type { AgregadoPlazos } from './plazosGuardados';
import type { AlmacenMemoria } from '@/services/redis/almacenMemoria';

export type ClasificarDocumento = (entrada: {
  imagen: Imagen;
  nombreArchivo?: string;
  zonaHoraria?: string;
}) => Promise<Clasificacion>;
import type {
  DatosSuscripcion, DecidirRespuesta, ErrorSuscripcion, NuevaSuscripcion, OpcionDecision, SolicitudCancelacion, Suscripcion,
} from './suscripcion';

export type Archivo = { mime: string; bytes: Uint8Array };
export type OpcionesCrear = { claveIdempotencia?: string };

export type ResultadoIniciarCorrida =
  | { resultado: 'iniciada' | 'en_curso'; runId: string }
  | { resultado: 'ya_lista' | 'sin_reintentos' };

/** Cómo termina una corrida. Ver `RepositorioCasos.cerrarCorrida`. */
export type CierreCorrida =
  | { estado: 'listo_para_aprobar'; cambios: Partial<Caso> }
  | { estado: 'plazos_guardados'; cambios: Partial<Caso> }
  | { estado: 'error'; error: ErrorCaso; cambios?: Partial<Caso> };

export interface RepositorioCasos {
  guardarPlazos(agregado: AgregadoPlazos, proximoAviso: Date | null): Promise<AgregadoPlazos>;
  leerPlazos(id: string): Promise<AgregadoPlazos | null>;
  plazosConAvisoHasta(hasta: Date, limite: number): Promise<string[]>;
  reservarAvisoPlazo(id: string, clave: string): Promise<boolean>;
  crear(datos: NuevoCaso, opciones?: OpcionesCrear): Promise<Caso>;

  // Aplica la transición perezosa `enviado` → `toca_seguimiento` cuando ya pasó
  // `seguimiento.programadoPara` (una sola vez) y devuelve el caso ya actualizado.
  leer(id: string): Promise<Caso | null>;
  /** Lectura pura para enlaces de correo: no ejecuta transiciones perezosas ni escribe. */
  leerSinEfectos(id: string): Promise<Caso | null>;

  /** R17: CAS de versión, tope 8 y acumulación; no toca corridas ni envíos ya iniciados. */
  guardarDatos(id: string, peticion: CompletarDatosPeticion): Promise<Caso>;

  // Adquisición atómica de la corrida (SET NX con vencimiento de 150 s).
  // 'iniciada': generó runId, borró eventos previos, sumó 1 a corridas, estado → procesando.
  // 'en_curso': hay otra corrida viva; devuelve su runId.
  // 'ya_lista': el caso está en listo_para_aprobar o posterior.
  // 'sin_reintentos': el caso está en error con 3 corridas.
  // Si el caso no existe lanza ErrorReclamo('CASO_NO_EXISTE').
  iniciarCorrida(id: string): Promise<ResultadoIniciarCorrida>;

  // Escrituras de la corrida. Lanzan CorridaObsoleta si runId no es el vigente
  // o si el estado ya no es 'procesando'. Así una corrida tardía no pisa nada.
  // `guardarEnCorrida` NO cambia el estado: lanza TransicionInvalida si `cambios.estado` es otro.
  guardarEnCorrida(id: string, runId: string, cambios: Partial<Caso>): Promise<Caso>;
  agregarEvento(id: string, runId: string, evento: EventoNuevo): Promise<void>;

  // Cierre ATÓMICO de la corrida. Es la ÚNICA vía para salir de 'procesando'.
  // En un solo paso: guarda los campos del resultado, cambia el estado, agrega los eventos
  // terminales y libera el candado de corrida. Los eventos terminales los pone el repositorio:
  //   listo_para_aprobar → `caso.estado` (listo_para_aprobar) + `caso.listo`
  //   error              → `caso.error` con el código y el mensaje de `cierre.error`
  // O ocurre todo o no ocurre nada: si el resultado no cumple los invariantes de `Caso`, lanza
  // y no queda ningún evento terminal. Con un runId viejo, o si la corrida ya cerró, lanza
  // CorridaObsoleta: no puede haber `caso.error` después de `caso.listo`, ni al revés.
  //
  // El orquestador real (paquete 1) DEBE terminar así, tanto en el éxito como en el error fatal,
  // y no emitir por su cuenta `caso.listo`, `caso.error` ni el `caso.estado` final. Esto resuelve
  // la diferencia entre 03-agentes.md §4 paso 11 (guardar y luego `caso.listo`) y
  // 06-api-y-contratos.md §4 (ninguna escritura de la corrida fuera de 'procesando'):
  // una lectura nunca ve `caso.listo` con estado 'procesando' ni sin carta.
  cerrarCorrida(id: string, runId: string, cierre: CierreCorrida): Promise<Caso>;

  // Escrituras fuera de la corrida (Mensajero, seguimiento). Validan TRANSICIONES.
  // No sacan un caso de 'procesando': eso solo lo hace `cerrarCorrida`.
  guardar(id: string, cambios: Partial<Caso>): Promise<Caso>;

  // Candado de envío (SET NX, 60 s). Devuelve el token de ESTA adquisición, o null si otro lo tiene.
  // `soltarCandadoEnvio` solo lo borra si el valor guardado sigue siendo ese token: quien perdió
  // el candado por vencimiento no suelta el de la petición que lo tomó después.
  tomarCandadoEnvio(id: string): Promise<string | null>;
  soltarCandadoEnvio(id: string, token: string): Promise<void>;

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
  indiceCorreo?: RepositorioIndiceCorreo;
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
  casoId: string, cartaVersion: number, deps: Servicios, persona?: Persona,
) => Promise<AprobarRespuesta>;

export type ResponderSeguimiento = (
  casoId: string, respuesta: 'resuelto' | 'sin_respuesta', deps: Servicios,
) => Promise<Caso>;

// Lo que devuelve lib/container.ts (dueño: el integrador)
export interface Contenedor {
  /** USE_FAKES: misma instancia usada por el alta y la lectura C5 del índice. */
  almacenIndiceCorreo?: AlmacenMemoria;
  /** Clasificador de entrada única. C2a conecta la implementación real. */
  clasificarDocumento?: ClasificarDocumento;
  servicios: Servicios;
  procesarCaso: ProcesarCaso;
  aprobarYEnviar: AprobarYEnviar;
  responderSeguimiento: ResponderSeguimiento;
  /** Módulo «Cancela a tiempo». `undefined` con la bandera SUSCRIPCIONES apagada. */
  suscripciones?: ModuloSuscripciones;
}
export type ObtenerContenedor = () => Contenedor;

// --- Módulo «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 8) ---

/** Cómo termina una corrida de suscripción. Ver `RepositorioSuscripciones.cerrarCorrida`. */
export type CierreCorridaSuscripcion =
  | { estado: 'vigilando'; cambios: Partial<Suscripcion> }
  | { estado: 'preparada'; cambios: Partial<Suscripcion> }
  | { estado: 'error'; error: ErrorSuscripcion; cambios?: Partial<Suscripcion> };

export interface RepositorioSuscripciones {
  // Fija `venceEn` = creadoEn + 45 días. El vencimiento es absoluto: ninguna escritura lo cambia.
  crear(datos: NuevaSuscripcion, opciones?: OpcionesCrear): Promise<Suscripcion>;

  // Aplica la transición perezosa `vigilando` → `toca_decidir` cuando ahora ≥ `aviso.instante`
  // (una sola vez; no depende del correo) y devuelve el registro ya actualizado.
  leer(id: string): Promise<Suscripcion | null>;
  leerSinEfectos(id: string): Promise<Suscripcion | null>;

  // Adquisición atómica de la corrida (candado de 150 s). Mismos resultados que en reclamos:
  // 'iniciada': generó runId, borró eventos previos, sumó 1 a corridas, estado → procesando y,
  //             si llega `cambios.fechaCobroManual`, la guarda en ese mismo paso.
  // 'en_curso': hay otra corrida viva; devuelve su runId.
  // 'ya_lista': el registro está en `vigilando` o posterior.
  // 'sin_reintentos': el registro está en error con 3 corridas.
  // Si el registro no existe lanza ErrorReclamo('SUSCRIPCION_NO_EXISTE').
  iniciarCorrida(id: string, cambios?: { fechaCobroManual: Fecha }): Promise<ResultadoIniciarCorrida>;

  // Lanza CorridaObsoleta si runId no es el vigente o si el estado ya no es 'procesando'.
  agregarEvento(id: string, runId: string, evento: EventoNuevo): Promise<void>;

  // Cierre ATÓMICO de la corrida. Es la ÚNICA vía para salir de 'procesando': guarda `cambios`
  // (incluido `aviso`, con su correo ya en `pendiente` o en `null`), cambia el estado, agrega el
  // evento terminal y libera el candado. Los eventos terminales los pone el repositorio:
  //   vigilando → `caso.listo` (no se emite ningún `caso.estado` final)
  //   error     → `caso.error` con el código y el mensaje de `cierre.error`
  // Si el resultado no cumple los invariantes de `Suscripcion`, lanza y no queda nada escrito.
  // Con un runId viejo, o si la corrida ya cerró, lanza CorridaObsoleta.
  cerrarCorrida(id: string, runId: string, cierre: CierreCorridaSuscripcion): Promise<Suscripcion>;

  // Escrituras fuera de la corrida (aviso, decisión). Validan TRANSICIONES_SUSCRIPCION.
  // No sacan un registro de 'procesando': eso solo lo hace `cerrarCorrida`.
  guardar(id: string, cambios: Partial<Suscripcion>): Promise<Suscripcion>;

  // Candado de envío (60 s), con token. Lo comparten `asegurarAviso` y `decidir`.
  tomarCandadoEnvio(id: string): Promise<string | null>;
  soltarCandadoEnvio(id: string, token: string): Promise<void>;

  leerEventos(id: string, desde?: number): Promise<EventoCaso[]>;
  leerCaptura(id: string): Promise<Archivo | null>;

  // Escritura CERCADA: como `guardar`, pero solo escribe si el candado de envío sigue siendo de `token`
  // (la comprobación y la escritura son un solo paso). Si venció o es de otra petición, lanza ENVIO_EN_CURSO
  // y no escribe nada. Es la única escritura que usa el mensajero mientras tiene el candado.
  guardarConCandado(id: string, token: string, cambios: Partial<Suscripcion>): Promise<Suscripcion>;

  // Marca de «envío en vuelo» (330 s): sobrevive al candado. Se pone antes de llamar al proveedor de correo
  // y se quita cuando la llamada termina, bien o mal; si la función muere, vence sola.
  //   - `marcarEnvioEnVuelo` devuelve la marca, o null si ya hay un envío en vuelo. DESPUÉS de poner la marca
  //     comprueba que el candado de envío sigue siendo de `token`; si no, quita la marca y lanza ENVIO_EN_CURSO.
  //     Así, quien perdió el candado no llega a llamar al proveedor, y quien lo tome después ve la marca.
  //   - `desmarcarEnvioEnVuelo` solo la quita si sigue siendo `marca`.
  marcarEnvioEnVuelo(id: string, token: string): Promise<string | null>;
  desmarcarEnvioEnVuelo(id: string, marca: string): Promise<void>;
  hayEnvioEnVuelo(id: string): Promise<boolean>;

  // Índice para el retroceso: registros cuyo aviso quedó programado en el proveedor.
  registrarAvisoProgramado(id: string): Promise<void>;
  listarAvisosProgramados(): Promise<string[]>;
}

export type ServiciosSuscripcion = {
  indiceCorreo?: RepositorioIndiceCorreo;
  suscripciones: RepositorioSuscripciones;
  correo: ServicioCorreo;                                 // el mismo de reclamos: única salida de correo
  limites: ServicioLimites;                               // INSTANCIA PROPIA, con prefijo `sus:`
  ahora(): Date;
};

// Paquete N1. `opciones.segundosAviso` es FOLLOWUP_SECONDS (o undefined).
export type ProcesarSuscripcion = (
  id: string, runId: string, deps: ServiciosSuscripcion, opciones: { segundosAviso?: number },
) => Promise<void>;

// Paquete N1. Validadores de código sobre `textoSolicitud`. Sin problemas = la solicitud se puede enviar.
export type ValidarSolicitud = (solicitud: SolicitudCancelacion, datos: DatosSuscripcion, hoy: Fecha) => ProblemaCarta[];

// Paquete N3. Idempotente y no depende del estado: actúa mientras `aviso.correo.estado = pendiente`
// y no exista `decision`. Nunca lanza por una falla del proveedor.
export type AsegurarAviso = (id: string, deps: ServiciosSuscripcion) => Promise<void>;

// Paquete N3. Lanza ErrorReclamo con el código de la ruta (SUSCRIPCION_NO_EXISTE, ESTADO_INVALIDO,
// ENVIO_EN_CURSO, DECISION_YA_TOMADA, SOLICITUD_NO_VALIDA con `problemas`, CORREO_FALLO).
export type DecidirSuscripcion = (
  id: string, opcion: OpcionDecision, deps: ServiciosSuscripcion,
) => Promise<DecidirRespuesta>;

// Paquete N3. Retroceso: cancela en el proveedor cada aviso `hecho` con instante futuro y lo marca `cancelado`.
export type RetirarAvisos = (deps: ServiciosSuscripcion) => Promise<{ cancelados: number; fallidos: string[] }>;

export type ModuloSuscripciones = {
  servicios: ServiciosSuscripcion;
  procesar: ProcesarSuscripcion;
  asegurarAviso: AsegurarAviso;
  decidir: DecidirSuscripcion;
  retirarAvisos: RetirarAvisos;
};
