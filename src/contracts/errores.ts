// Códigos de error y sus textos. Fuente: docs/spec/06-api-y-contratos.md, sección 5.
import { z } from 'zod';
import type { AgenteId, Pais, ProblemaCarta } from './agentes';

export const CodigoError = z.enum([
  'DATOS_INVALIDOS',
  'ARCHIVO_GRANDE',
  'LIMITE_ALCANZADO',
  'EN_MANTENIMIENTO',
  'CASO_NO_EXISTE',
  'ESTADO_INVALIDO',
  'ENVIO_EN_CURSO',
  'CORRIDA_EN_CURSO',
  'LIMITE_CAMBIOS_CORREO',
  'SIN_REINTENTOS',
  'RELATO_VACIO',
  'TRANSCRIPCION_FALLO',
  'BOLETA_ILEGIBLE',
  'FALTA_FECHA',
  'TIEMPO_AGOTADO',
  'CARTA_NO_VALIDA',
  'CORREO_FALLO',
  'DESTINO_NO_PERMITIDO',
  'ERROR_INTERNO',
  // Módulo «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 7)
  'SUSCRIPCION_NO_EXISTE',
  'CAPTURA_ILEGIBLE',
  'FALTA_FECHA_COBRO',
  'COBRO_YA_PASO',
  'COBRO_MUY_LEJOS',
  'SOLICITUD_NO_VALIDA',
  'DECISION_YA_TOMADA',
  'ENTRADA_VENCIDA', 'TOKEN_INVALIDO', 'TOKEN_VENCIDO', 'EN_CURSO', 'YA_DECIDIDO',
  'FALTA_PERSONA', 'CAMINO_NO_DISPONIBLE',
  'VERSION_DESACTUALIZADA', 'LIMITE_DATOS', 'FALTAN_DATOS',
  'FECHA_INVALIDA', 'FECHA_FUTURA', 'PAIS_NO_VALIDO', 'DATO_INVALIDO',
  'FALTA_CANAL_COMPRA',
  'FALTA_PRECIO_BOLETO', 'FALTA_DURACION_RETRASO', 'FALTA_CAUSA', 'FALTA_ELECCION', 'VUELO_FUERA_DE_ALCANCE',
  'FALTA_RECONOCE_COMERCIO', 'COBRO_NO_ENCONTRADO', 'CAPTURA_SIN_MOVIMIENTOS',
]);
export type CodigoError = z.infer<typeof CodigoError>;

type DefinicionError = {
  /** Estado HTTP. null = no llega por HTTP: va en el evento `caso.error` y en `caso.error`. */
  http: number | null;
  /** Texto para la persona (México). */
  texto: string;
};

export const ERRORES: Record<CodigoError, DefinicionError> = {
  DATOS_INVALIDOS: { http: 400, texto: 'Falta un dato. Revisa tu nombre, tu correo y la foto.' },
  ARCHIVO_GRANDE: { http: 413, texto: 'La foto o el audio pesan demasiado. Prueba con una nota más corta.' },
  LIMITE_ALCANZADO: { http: 429, texto: 'Hoy ya recibimos muchos reclamos. Inténtalo más tarde.' },
  EN_MANTENIMIENTO: { http: 503, texto: 'Estamos en mantenimiento. Vuelve en un rato.' },
  CASO_NO_EXISTE: { http: 404, texto: 'No encontramos este reclamo.' },
  ESTADO_INVALIDO: { http: 409, texto: 'Este reclamo todavía no está listo para ese paso.' },
  ENVIO_EN_CURSO: { http: 409, texto: 'Ya estamos enviando tu reclamo.' },
  CORRIDA_EN_CURSO: { http: 409, texto: 'Estamos preparando tu caso. Espera un momento antes de cambiar los datos.' },
  LIMITE_CAMBIOS_CORREO: { http: 429, texto: 'Ya cambiaste el correo tres veces. Conservamos el último que guardaste.' },
  SIN_REINTENTOS: { http: 409, texto: 'Ya lo intentamos varias veces. Empieza un reclamo nuevo.' },
  RELATO_VACIO: { http: null, texto: 'No alcanzamos a entender qué pasó. Escríbelo con un poco más de detalle.' },
  TRANSCRIPCION_FALLO: { http: null, texto: 'No pudimos escuchar tu nota de voz. Escríbenos qué pasó.' },
  BOLETA_ILEGIBLE: { http: null, texto: 'No pudimos leer el ticket. Sácale otra foto, con luz y de frente.' },
  FALTA_FECHA: { http: null, texto: 'No encontramos la fecha de compra. Sácale otra foto al ticket.' },
  TIEMPO_AGOTADO: { http: null, texto: 'Nos demoramos más de la cuenta. Inténtalo de nuevo.' },
  CARTA_NO_VALIDA: { http: 422, texto: 'No pudimos dejar la carta en condiciones de enviarse. Inténtalo de nuevo.' },
  CORREO_FALLO: { http: 502, texto: 'No pudimos enviar el correo. Tu carta está guardada; inténtalo de nuevo.' },
  DESTINO_NO_PERMITIDO: { http: 500, texto: 'Algo falló de nuestro lado. Inténtalo de nuevo.' }, // interno; no se muestra
  ERROR_INTERNO: { http: 500, texto: 'Algo falló de nuestro lado. Inténtalo de nuevo.' },
  SUSCRIPCION_NO_EXISTE: { http: 404, texto: 'No encontramos esta suscripción.' },
  CAPTURA_ILEGIBLE: { http: null, texto: 'No pudimos leer la captura. Sube otra donde se vea el nombre del servicio.' },
  FALTA_FECHA_COBRO: { http: null, texto: 'No encontramos la fecha del cobro. Escríbela y seguimos.' },
  COBRO_YA_PASO: { http: null, texto: 'Ese cobro ya pasó. Si la fecha está mal, corrígela.' },
  COBRO_MUY_LEJOS: { http: null, texto: 'Por ahora solo avisamos cobros de los próximos 30 días.' },
  SOLICITUD_NO_VALIDA: { http: 422, texto: 'No pudimos dejar la solicitud en condiciones de enviarse. Inténtalo de nuevo.' },
  DECISION_YA_TOMADA: { http: 409, texto: 'Ya registramos tu decisión.' },
  ENTRADA_VENCIDA: { http: 410, texto: 'Tu foto ya no está. Súbela otra vez.' },
  TOKEN_INVALIDO: { http: 400, texto: 'Este enlace no es válido.' },
  TOKEN_VENCIDO: { http: 410, texto: 'Este enlace venció.' },
  EN_CURSO: { http: 202, texto: 'Estamos terminando este paso. Espera un momento.' },
  YA_DECIDIDO: { http: 409, texto: 'Ya registramos una decisión para este caso.' },
  FALTA_PERSONA: { http: 422, texto: 'Falta tu nombre y correo para enviar el reclamo.' },
  CAMINO_NO_DISPONIBLE: { http: 409, texto: 'Este camino no está disponible para tu documento y país.' },
  VERSION_DESACTUALIZADA: { http: 409, texto: 'Los datos cambiaron en otra pestaña. Revisa la versión actual.' },
  LIMITE_DATOS: { http: 429, texto: 'Ya completaste datos ocho veces en este caso. Empieza uno nuevo.' },
  FALTAN_DATOS: { http: 422, texto: 'Completa los datos que faltan para preparar el caso.' },
  FECHA_INVALIDA: { http: 422, texto: 'Esa fecha no es válida. Revísala para continuar.' },
  FECHA_FUTURA: { http: 422, texto: 'La fecha de compra no puede ser posterior a hoy. Revísala.' },
  PAIS_NO_VALIDO: { http: 422, texto: 'Ese país no está disponible para calcular tus plazos.' },
  DATO_INVALIDO: { http: 422, texto: 'Revisa el dato para calcular tus plazos.' },
  FALTA_CANAL_COMPRA: { http: null, texto: '¿Lo compraste por internet o por teléfono?' },
  FALTA_PRECIO_BOLETO: { http: null, texto: '¿Cuánto pagaste por el boleto?' },
  FALTA_DURACION_RETRASO: { http: null, texto: '¿Cuánto se retrasó tu vuelo?' },
  FALTA_CAUSA: { http: null, texto: '¿Qué causa te dio la aerolínea?' },
  FALTA_ELECCION: { http: null, texto: '¿Qué prefieres?' },
  VUELO_FUERA_DE_ALCANCE: { http: null, texto: 'Por ahora solo vemos vuelos nacionales en México. Te dejamos una carta simple.' },
  FALTA_RECONOCE_COMERCIO: { http: null, texto: '¿Le compraste algo a este comercio?' },
  COBRO_NO_ENCONTRADO: { http: null, texto: '¿Cuál de estos cobros es?' },
  CAPTURA_SIN_MOVIMIENTOS: { http: null, texto: 'No encontramos cobros en tu captura. Sube una donde se vean la fecha, el comercio y el monto.' },
};

/** Texto para la persona. En Chile, «ticket» se reemplaza por «boleta». */
export function mensajeError(codigo: CodigoError, pais: Pais | null = 'MX'): string {
  const texto = ERRORES[codigo].texto;
  if (pais !== 'CL') return texto;
  return texto.replace(/\bal ticket\b/g, 'a la boleta').replace(/\bel ticket\b/g, 'la boleta').replace(/\bticket\b/g, 'boleta');
}

/** Estado HTTP de un código. Los que no viajan por HTTP responden 500 si llegaran a una ruta. */
export function httpDeError(codigo: CodigoError): number {
  return ERRORES[codigo].http ?? 500;
}

/**
 * Error de dominio con código. Las rutas lo convierten en `RespuestaError` con su estado HTTP.
 * Lo lanzan los servicios (`aprobarYEnviar`, `responderSeguimiento`, `ServicioCorreo.enviar`...).
 */
function esErrorCon(valor: unknown, nombre: string): boolean {
  return typeof valor === 'object' && valor !== null && (valor as { name?: unknown }).name === nombre;
}

export class ErrorReclamo extends Error {
  // En `next dev` cada ruta puede cargar su propia copia de este módulo: se reconoce por nombre.
  static override [Symbol.hasInstance](valor: unknown): boolean {
    return esErrorCon(valor, 'ErrorReclamo');
  }

  readonly codigo: CodigoError;
  readonly problemas: ProblemaCarta[] | undefined;

  constructor(codigo: CodigoError, opciones: { mensaje?: string; problemas?: ProblemaCarta[]; causa?: unknown } = {}) {
    super(opciones.mensaje ?? ERRORES[codigo].texto, opciones.causa === undefined ? undefined : { cause: opciones.causa });
    this.name = 'ErrorReclamo';
    this.codigo = codigo;
    this.problemas = opciones.problemas;
  }
}

/** Lo lanza un agente cuando falla. El orquestador decide el respaldo. */
export class ErrorAgente extends Error {
  // En `next dev` cada ruta puede cargar su propia copia de este módulo: se reconoce por nombre.
  static override [Symbol.hasInstance](valor: unknown): boolean {
    return esErrorCon(valor, 'ErrorAgente');
  }

  readonly codigo: CodigoError;
  readonly seRecupera: boolean;
  readonly agente: AgenteId | null;

  constructor(codigo: CodigoError, opciones: { seRecupera: boolean; agente?: AgenteId; mensaje?: string; causa?: unknown }) {
    super(opciones.mensaje ?? ERRORES[codigo].texto, opciones.causa === undefined ? undefined : { cause: opciones.causa });
    this.name = 'ErrorAgente';
    this.codigo = codigo;
    this.seRecupera = opciones.seRecupera;
    this.agente = opciones.agente ?? null;
  }
}

/**
 * La escritura pertenece a una corrida que ya no es la vigente, o el caso ya no está en `procesando`.
 * La lanzan `guardarEnCorrida`, `agregarEvento` y `cerrarCorrida`.
 */
export class CorridaObsoleta extends Error {
  // En `next dev` cada ruta puede cargar su propia copia de este módulo: se reconoce por nombre.
  static override [Symbol.hasInstance](valor: unknown): boolean {
    return esErrorCon(valor, 'CorridaObsoleta');
  }

  readonly casoId: string;
  readonly runId: string;

  constructor(casoId: string, runId: string) {
    super(`La corrida ${runId} del caso ${casoId} ya no es la vigente`);
    this.name = 'CorridaObsoleta';
    this.casoId = casoId;
    this.runId = runId;
  }
}

/** `guardar` recibió un cambio de estado que no está en `TRANSICIONES`. */
export class TransicionInvalida extends Error {
  // En `next dev` cada ruta puede cargar su propia copia de este módulo: se reconoce por nombre.
  static override [Symbol.hasInstance](valor: unknown): boolean {
    return esErrorCon(valor, 'TransicionInvalida');
  }

  readonly de: string;
  readonly a: string;

  constructor(de: string, a: string) {
    super(`Transición no permitida: ${de} → ${a}`);
    this.name = 'TransicionInvalida';
    this.de = de;
    this.a = a;
  }
}
