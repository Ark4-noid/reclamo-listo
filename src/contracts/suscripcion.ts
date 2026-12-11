// Módulo «Cancela a tiempo»: registro de una suscripción, estados, transiciones e invariantes.
// Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 7.
// `Suscripcion` no es un `Caso`: este archivo no modifica ningún esquema de reclamos.
import { z } from 'zod';
import { AgenteId, Fecha } from './agentes';
import { Efecto, MAX_CORRIDAS, MIMES_BOLETA, Persona } from './caso';
import { CodigoError } from './errores';
import { EventoCaso } from './eventos';

/** Solo se registran cobros de hoy, mañana o los próximos 30 días (fecha de México). */
export const MAX_DIAS_COBRO = 30;
/** Vencimiento absoluto del registro, fijado al crear. Nunca se extiende. */
export const DIAS_VIDA_SUSCRIPCION = 45;
/** Máximo de corridas por registro: el mismo de reclamos. */
export const MAX_CORRIDAS_SUSCRIPCION = MAX_CORRIDAS;
/** Peso máximo de la captura, ya reducida en el navegador. */
export const MAX_BYTES_CAPTURA = 1_000_000;

export const EstadoSuscripcion = z.enum([
  'recibido', 'procesando', 'vigilando', 'toca_decidir',
  'solicitud_enviada', 'mantenida', 'error', 'preparada',
]);
export type EstadoSuscripcion = z.infer<typeof EstadoSuscripcion>;

// Lo que recibe RepositorioSuscripciones.crear
export const NuevaSuscripcion = z.object({
  persona: Persona.nullable(),
  captura: z.object({ mime: z.enum(MIMES_BOLETA), bytes: z.instanceof(Uint8Array) }),
});
export type NuevaSuscripcion = z.infer<typeof NuevaSuscripcion>;

// Salida del Lector
export const LecturaSuscripcion = z.object({
  legible: z.boolean(),
  servicio: z.string().max(120).nullable(),
  plan: z.string().max(120).nullable(),
  monto: z.number().nonnegative().nullable(),            // solo en pesos mexicanos
  fechaInicio: Fecha.nullable(),
  diasPrueba: z.number().int().min(1).max(31).nullable(),
  fechaCobro: Fecha.nullable(),                          // solo si está escrita
  confianza: z.enum(['alta', 'media', 'baja']),
  observaciones: z.string().max(300).nullable(),
});
export type LecturaSuscripcion = z.infer<typeof LecturaSuscripcion>;

// Salida del cruce, ya saneada
export const DatosSuscripcion = z.object({
  servicio: z.string().max(60),
  plan: z.string().max(60).nullable(),
  monto: z.number().nonnegative().nullable(),
  moneda: z.literal('MXN'),
  fechaInicio: Fecha.nullable(),
  diasPrueba: z.number().int().nullable(),
  fechaCobro: Fecha,
  fechaCobroOrigen: z.enum(['captura', 'calculada', 'persona']),
  discrepancias: z.array(z.string().max(200)).max(3),
});
export type DatosSuscripcion = z.infer<typeof DatosSuscripcion>;

// Objeto simple, sin invariantes propios: así el Detective puede usar `.omit()` para pedirle al modelo
// solo lo que no fija el código. Los invariantes del canal se comprueban en `Suscripcion`.
export const CanalCancelacion = z.object({
  tipo: z.enum(['pagina', 'no_encontrado']),
  urlCancelacion: z.url().nullable(),
  pasos: z.array(z.string().max(200)).min(1).max(6),
  pasosVerificados: z.boolean(),                         // lo fija el código
  fuenteUrl: z.url().nullable(),
  fuenteTitulo: z.string().max(200).nullable(),
  verificado: z.boolean(),                               // lo fija el código
  origen: z.enum(['pagina', 'directorio', 'ninguno']),
  demostracion: z.boolean(),                             // servicio ficticio del directorio
  descartados: z.array(z.object({ valor: z.string().max(200), motivo: z.string().max(160) })).max(3),
});
export type CanalCancelacion = z.infer<typeof CanalCancelacion>;

export const SolicitudCancelacion = z.object({
  asunto: z.string().max(120),
  destinatario: z.string().max(160),
  bloqueDatos: z.string().max(300),
  parrafoSolicitud: z.string().max(300),
  correoContacto: z.email().nullable(),
  fecha: Fecha,
  origen: z.literal('plantilla'),
});
export type SolicitudCancelacion = z.infer<typeof SolicitudCancelacion>;

export const Aviso = z.object({
  instante: z.iso.datetime(),                            // EL instante: Resend, GET, página y pantallas
  instanteReal: z.iso.datetime(),                        // fecha comercial; solo se muestra
  adelantado: z.boolean(),
  segundosAdelanto: z.number().int().positive().nullable(),
  programado: z.boolean(),                               // true = se envía con scheduledAt = instante
  para: z.email(),
  asunto: z.string().max(160),
  correo: Efecto.nullable(),                             // clave `aviso-sus:{id}`. null = correo no permitido
  // true = al decidir, el proveedor rechazó de forma definitiva cancelar el aviso programado: puede llegar igual.
  sinCancelar: z.boolean().optional(),
});
export type Aviso = z.infer<typeof Aviso>;

export const Decision = z.object({
  opcion: z.enum(['cancelar', 'mantener']),              // congelada antes del primer efecto
  en: z.iso.datetime(),
  para: z.email().nullable(),                            // destino efectivo; null al mantener
  asunto: z.string().nullable(),
  correo: Efecto.nullable(),                             // clave `cancelacion:{id}`. null al mantener
});
export type Decision = z.infer<typeof Decision>;

export const OpcionDecision = Decision.shape.opcion;
export type OpcionDecision = z.infer<typeof OpcionDecision>;

export const ErrorSuscripcion = z.object({
  codigo: CodigoError,
  mensaje: z.string().max(300),                          // texto para la persona
  agente: AgenteId.nullable(),
});
export type ErrorSuscripcion = z.infer<typeof ErrorSuscripcion>;

/** Sin invariantes entre campos. Para `.partial()`, `.pick()` y similares. */
export const SuscripcionBase = z.object({
  id: z.string(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
  venceEn: z.iso.datetime(),                             // creadoEn + 45 días; no cambia
  estado: EstadoSuscripcion,
  runId: z.string().nullable(),
  corridas: z.number().int(),                            // máximo 3
  persona: Persona.nullable().default(null),
  fechaCobroManual: Fecha.nullable(),
  lectura: LecturaSuscripcion.nullable(),
  datos: DatosSuscripcion.nullable(),
  canal: CanalCancelacion.nullable(),
  solicitud: SolicitudCancelacion.nullable(),
  aviso: Aviso.nullable(),
  decision: Decision.nullable(),
  error: ErrorSuscripcion.nullable(),
});

/** `vigilando` o posterior: la corrida terminó bien y el registro ya tiene todo preparado. */
export const ESTADOS_SUSCRIPCION_LISTA: readonly EstadoSuscripcion[] = ['vigilando', 'toca_decidir', 'solicitud_enviada', 'mantenida'];

/** La persona ya decidió y el trámite terminó. */
export const ESTADOS_SUSCRIPCION_FINALES: readonly EstadoSuscripcion[] = ['solicitud_enviada', 'mantenida'];

export const Suscripcion = SuscripcionBase.superRefine((s, ctx) => {
  const falla = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

  // estado ∈ {vigilando, toca_decidir, solicitud_enviada, mantenida} ⇒ datos, canal, solicitud y aviso no nulos
  if (ESTADOS_SUSCRIPCION_LISTA.includes(s.estado)) {
    for (const campo of ['datos', 'canal', 'solicitud', 'aviso', 'persona'] as const) {
      if (s[campo] === null) falla([campo], `${campo} no puede ser nulo en estado ${s.estado}`);
    }
    if (s.solicitud?.correoContacto === null) falla(['solicitud', 'correoContacto'], 'Una suscripción activa exige correo de contacto');
  }

  if (s.estado === 'preparada') {
    for (const campo of ['datos', 'canal', 'solicitud'] as const) {
      if (s[campo] === null) falla([campo], `${campo} no puede ser nulo en estado preparada`);
    }
    if (s.persona !== null || s.aviso !== null || s.decision !== null) {
      falla(['aviso'], 'Una suscripción preparada todavía no tiene contacto, aviso ni decisión');
    }
    if (s.solicitud && s.solicitud.correoContacto !== null) falla(['solicitud', 'correoContacto'], 'Una suscripción preparada no inventa un contacto');
  }

  // estado = solicitud_enviada ⇒ decision.opcion = cancelar y decision.correo.estado = hecho
  if (s.estado === 'solicitud_enviada') {
    if (s.decision?.opcion !== 'cancelar') falla(['decision', 'opcion'], 'En solicitud_enviada la decisión es cancelar');
    if (s.decision?.correo?.estado !== 'hecho') falla(['decision', 'correo', 'estado'], 'En solicitud_enviada el correo debe estar hecho');
  }

  // estado = mantenida ⇒ decision.opcion = mantener y decision.correo = null
  if (s.estado === 'mantenida') {
    if (s.decision?.opcion !== 'mantener') falla(['decision', 'opcion'], 'En mantenida la decisión es mantener');
    if (s.decision && s.decision.correo !== null) falla(['decision', 'correo'], 'Al mantener no se envía ningún correo');
  }

  // decision no nula ⇒ aviso.correo no está pendiente
  if (s.decision && s.aviso?.correo?.estado === 'pendiente') {
    falla(['aviso', 'correo', 'estado'], 'Con una decisión tomada no puede quedar un aviso pendiente');
  }

  // canal.tipo = pagina ⇒ urlCancelacion y fuenteUrl no nulos;
  // no_encontrado ⇒ urlCancelacion nulo, verificado = false, origen = ninguno
  if (s.canal?.tipo === 'pagina') {
    if (s.canal.urlCancelacion === null) falla(['canal', 'urlCancelacion'], 'Un canal de tipo pagina lleva urlCancelacion');
    if (s.canal.fuenteUrl === null) falla(['canal', 'fuenteUrl'], 'Un canal de tipo pagina lleva fuenteUrl');
  }
  if (s.canal?.tipo === 'no_encontrado') {
    if (s.canal.urlCancelacion !== null) falla(['canal', 'urlCancelacion'], 'Un canal no encontrado no lleva urlCancelacion');
    if (s.canal.verificado) falla(['canal', 'verificado'], 'Un canal no encontrado no está verificado');
    if (s.canal.origen !== 'ninguno') falla(['canal', 'origen'], 'Un canal no encontrado tiene origen ninguno');
  }

  // aviso.adelantado ⇔ segundosAdelanto no nulo
  if (s.aviso && s.aviso.adelantado !== (s.aviso.segundosAdelanto !== null)) {
    falla(['aviso', 'segundosAdelanto'], 'segundosAdelanto existe solo si el aviso está adelantado');
  }
});
export type Suscripcion = z.infer<typeof Suscripcion>;

/** Una preparación sin contacto solo está disponible durante sus primeras 24 horas (R7). */
export function preparadaVencida(s: Pick<Suscripcion, 'estado' | 'creadoEn'>, ahora: Date): boolean {
  return s.estado === 'preparada' && ahora.getTime() >= Date.parse(s.creadoEn) + 86_400_000;
}

/** Único punto de entrada para registros persistidos, compatible con los anteriores a v2. */
export function decodificarSuscripcion(json: unknown): Suscripcion {
  const datos: unknown = typeof json === 'string' ? JSON.parse(json) : json;
  if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) return Suscripcion.parse(datos);
  return Suscripcion.parse({
    runId: null, persona: null, fechaCobroManual: null, lectura: null, datos: null,
    canal: null, solicitud: null, aviso: null, decision: null, error: null, ...datos,
  });
}

/**
 * Tabla única de transiciones. `RepositorioSuscripciones.guardar` rechaza cualquier otra.
 *
 * | De                       | A                              | Quién                                                   |
 * | recibido                 | procesando                     | Ruta procesar, al adquirir el candado                   |
 * | error                    | procesando                     | Ruta procesar (reintento o fecha manual), corridas < 3  |
 * | procesando               | vigilando, error               | Orquestador, solo con `cerrarCorrida`                   |
 * | vigilando                | toca_decidir                   | Lectura del registro, cuando ahora ≥ aviso.instante     |
 * | vigilando, toca_decidir  | solicitud_enviada, mantenida   | La persona, por `decidir`                               |
 */
export const TRANSICIONES_SUSCRIPCION: Readonly<Record<EstadoSuscripcion, readonly EstadoSuscripcion[]>> = {
  recibido: ['procesando'],
  procesando: ['vigilando', 'preparada', 'error'],
  preparada: ['vigilando'],
  error: ['procesando'],
  vigilando: ['toca_decidir', 'solicitud_enviada', 'mantenida'],
  toca_decidir: ['solicitud_enviada', 'mantenida'],
  solicitud_enviada: [],
  mantenida: [],
};

export function puedeTransicionarSuscripcion(de: EstadoSuscripcion, a: EstadoSuscripcion): boolean {
  return TRANSICIONES_SUSCRIPCION[de].includes(a);
}

// --- Textos fijos de la solicitud ---------------------------------------------

/** Párrafo fijo de la solicitud. No dice «próximo» ni «antes de»: sirve aunque el cobro ya haya pasado. */
export const PARRAFO_SOLICITUD = 'Solicito la cancelación de mi suscripción y que no se realicen nuevos cargos automáticos.';

/** Cierre fijo. Dice a dónde responder; no afirma con qué correo está registrada la cuenta. */
export function cierreSolicitud(correoContacto: string | null): string {
  return `Agradeceré la confirmación por escrito. Pueden responderme a ${correoContacto ?? '[Tu correo]'}.`;
}

/** Párrafos de la solicitud, siempre en el mismo orden: bloqueDatos · parrafoSolicitud · cierre fijo. */
export function parrafosSolicitud(s: SolicitudCancelacion): string[] {
  return [s.bloqueDatos, s.parrafoSolicitud, cierreSolicitud(s.correoContacto)]
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

/**
 * Texto completo de la solicitud. Es la ÚNICA función que lo compone: la usan la pantalla,
 * el correo y los validadores. No incluye encabezado, saludo ni firma.
 */
export const textoSolicitud = (s: SolicitudCancelacion): string => parrafosSolicitud(s).join('\n\n');

// --- Rutas (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 9) -------

/** Campos de texto de `POST /api/suscripciones`. La captura se valida aparte por tipo y peso. */
export const CrearSuscripcionCampos = z.object({
  nombre: z.string().trim().min(2).max(80),
  correo: z.email(),
});
export type CrearSuscripcionCampos = z.infer<typeof CrearSuscripcionCampos>;

export const CrearSuscripcionRespuesta = z.object({ id: z.string() });   // 201
export type CrearSuscripcionRespuesta = z.infer<typeof CrearSuscripcionRespuesta>;

/** Cuerpo opcional de `POST /api/suscripciones/:id/procesar`. Responde `ProcesarRespuesta`. */
export const ProcesarSuscripcionPeticion = z.object({ fechaCobroManual: Fecha.optional() });
export type ProcesarSuscripcionPeticion = z.infer<typeof ProcesarSuscripcionPeticion>;

export const SuscripcionConEventos = z.object({
  suscripcion: Suscripcion,
  eventos: z.array(EventoCaso),                          // de la corrida vigente, con seq > desde
  ahora: z.iso.datetime(),                               // hora del servidor: la página calcula con ella
});
export type SuscripcionConEventos = z.infer<typeof SuscripcionConEventos>;

export const DecidirPeticion = z.object({ decision: OpcionDecision });
export type DecidirPeticion = z.infer<typeof DecidirPeticion>;

/** Qué pasó con cada efecto de la decisión. `aviso`: el correo de aviso. `solicitud`: el correo de cancelación. */
export const PasoDecision = z.object({
  paso: z.enum(['aviso', 'solicitud']),
  ok: z.boolean(),
  texto: z.string().max(160),
});
export type PasoDecision = z.infer<typeof PasoDecision>;

export const DecidirRespuesta = z.object({ suscripcion: Suscripcion, pasos: z.array(PasoDecision) });
export type DecidirRespuesta = z.infer<typeof DecidirRespuesta>;

export const ContactoSuscripcionPeticion = CrearSuscripcionCampos;
export type ContactoSuscripcionPeticion = z.infer<typeof ContactoSuscripcionPeticion>;
export const ContactoSuscripcionRespuesta = z.object({ suscripcion: Suscripcion });
export type ContactoSuscripcionRespuesta = z.infer<typeof ContactoSuscripcionRespuesta>;

/** Resumen público mínimo, sin persona, correo, solicitud ni tokens. Fuente: v2/10 R6. */
export const ResumenSuscripcion = z.strictObject({
  id: z.string(),
  tipo: z.literal('suscripcion'),
  estado: EstadoSuscripcion,
  estadoTexto: z.string(),
  servicio: z.string().nullable(),
  fechaCobro: Fecha.nullable(),
  montoTexto: z.string().max(80).nullable(),
  actualizadoEn: z.iso.datetime(),
});
export type ResumenSuscripcion = z.infer<typeof ResumenSuscripcion>;
