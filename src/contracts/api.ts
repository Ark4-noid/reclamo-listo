// Peticiones y respuestas de las rutas. Fuente: docs/spec/06-api-y-contratos.md, sección 3.
import { z } from 'zod';
import { Pais, ProblemaCarta } from './agentes';
import { Caso, MIMES_AUDIO, MIMES_BOLETA, Persona, TipoCaso } from './caso';
import { CausaVuelo, Clasificacion, EleccionVuelo, TipoDocumento } from './documentos';
import { CodigoError } from './errores';
import { EventoCaso } from './eventos';

// Forma única de error
export const RespuestaError = z.object({
  error: z.object({
    codigo: CodigoError,
    mensaje: z.string(),
    problemas: z.array(ProblemaCarta).optional(),   // solo con CARTA_NO_VALIDA
  }),
});
export type RespuestaError = z.infer<typeof RespuestaError>;

// --- POST /api/casos (multipart/form-data) ---------------------------------

export const MAX_BYTES_BOLETA = 1_000_000;        // 1 MB, ya reducida en el navegador
export const MAX_BYTES_AUDIO = 2_500_000;         // 2,5 MB
export const MAX_BYTES_CUERPO = 4_000_000;        // Vercel corta en 4,5 MB
export const RELATO_MIN = 15;
export const RELATO_MAX = 4000;

/** Campos de texto del formulario. Los archivos (`boleta`, `audio`) se validan aparte por tipo y peso. */
export const CrearCasoCampos = z.object({
  nombre: z.string().trim().min(2).max(80),
  correo: z.email(),
  pais: Pais,
  relato: z.string().trim().min(RELATO_MIN).max(RELATO_MAX).nullable(),
});
export type CrearCasoCampos = z.infer<typeof CrearCasoCampos>;

export const MimeBoleta = z.enum(MIMES_BOLETA);
export const MimeAudio = z.enum(MIMES_AUDIO);

export const ArchivoFoto = z.object({
  mime: MimeBoleta,
  bytes: z.instanceof(Uint8Array).refine(b => b.byteLength > 0 && b.byteLength <= MAX_BYTES_BOLETA),
});
export type ArchivoFoto = z.infer<typeof ArchivoFoto>;
export const ArchivoAudio = z.object({
  mime: MimeAudio,
  bytes: z.instanceof(Uint8Array).refine(b => b.byteLength > 0 && b.byteLength <= MAX_BYTES_AUDIO),
});
export type ArchivoAudio = z.infer<typeof ArchivoAudio>;

export const CrearCasoRespuesta = z.object({ id: z.string() });          // 201
export type CrearCasoRespuesta = z.infer<typeof CrearCasoRespuesta>;

// --- POST /api/casos/:id/procesar ------------------------------------------

export const ProcesarRespuesta = z.object({ runId: z.string() });        // 202 iniciada · 200 ya había
export type ProcesarRespuesta = z.infer<typeof ProcesarRespuesta>;

// --- GET /api/casos/:id?desde=<seq> ----------------------------------------

export const CasoConEventos = z.object({
  caso: Caso,
  eventos: z.array(EventoCaso),      // de la corrida vigente, con seq > desde (por defecto, todos)
  ahora: z.iso.datetime(),           // hora del servidor, para programar la lectura del seguimiento
  // Cuándo saldría el recordatorio si la carta se aprobara ahora (misma regla que al programarlo).
  // No nulo solo en listo_para_aprobar.
  seguimientoPrevisto: z.iso.datetime().nullable().optional(),
});
export type CasoConEventos = z.infer<typeof CasoConEventos>;

// --- POST /api/casos/:id/aprobar -------------------------------------------

export const AprobarPeticion = z.object({
  cartaVersion: z.number().int(),    // la versión que la persona vio en pantalla
  // Opcional solo para clientes anteriores: la ruta nueva exige persona si el caso no la tiene.
  persona: Persona.optional(),
});
export type AprobarPeticion = z.infer<typeof AprobarPeticion>;

export const PasoEnvio = z.object({
  paso: z.enum(['pdf', 'correo', 'seguimiento']),
  ok: z.boolean(),
  texto: z.string().max(160),
});
export type PasoEnvio = z.infer<typeof PasoEnvio>;

export const AprobarRespuesta = z.object({ caso: Caso, pasos: z.array(PasoEnvio) });
export type AprobarRespuesta = z.infer<typeof AprobarRespuesta>;

// --- POST /api/casos/:id/seguimiento ---------------------------------------

export const SeguimientoPeticion = z.object({ respuesta: z.enum(['resuelto', 'sin_respuesta']) });
export type SeguimientoPeticion = z.infer<typeof SeguimientoPeticion>;

export const SeguimientoRespuesta = z.object({ caso: Caso });
export type SeguimientoRespuesta = z.infer<typeof SeguimientoRespuesta>;

// --- Entrada única (multipart; el tipo y peso de los archivos se validan aparte) ---
export const CrearEntradaPeticion = z.object({ foto: ArchivoFoto });
export type CrearEntradaPeticion = z.infer<typeof CrearEntradaPeticion>;
export const CrearEntradaRespuesta = z.object({ id: z.string(), clasificacion: Clasificacion });
export type CrearEntradaRespuesta = z.infer<typeof CrearEntradaRespuesta>;

export const IniciarEntradaCampos = z.object({
  relato: z.string().trim().min(RELATO_MIN).max(RELATO_MAX).optional(),
  tipoElegido: TipoDocumento.exclude(['otro']).optional(),
  modo: z.literal('plazos').optional(),
});
export type IniciarEntradaCampos = z.infer<typeof IniciarEntradaCampos>;
export const IniciarEntradaPeticion = IniciarEntradaCampos.extend({ audio: ArchivoAudio.optional() });
export type IniciarEntradaPeticion = z.infer<typeof IniciarEntradaPeticion>;
export const IniciarEntradaRespuesta = z.object({
  tipo: z.enum(['reclamo', 'retracto', 'plazos', 'vuelo', 'cobro', 'suscripcion']),
  id: z.string(),
  url: z.string().min(1),
});
export type IniciarEntradaRespuesta = z.infer<typeof IniciarEntradaRespuesta>;

export const DatosProcesar = z.object({
  canalCompra: z.enum(['a_distancia', 'tienda', 'desconocido']).optional(),
  fechaEntrega: z.iso.date().optional(),
  sinConfirmacionEscrita: z.boolean().optional(),
  relato: z.string().trim().min(RELATO_MIN).max(RELATO_MAX).optional(),
  audio: ArchivoAudio.optional(),
  precioBoleto: z.number().positive().optional(),
  minutosRetraso: z.number().int().nonnegative().optional(),
  causa: CausaVuelo.optional(),
  eleccion: EleccionVuelo.optional(),
});
export type DatosProcesar = z.infer<typeof DatosProcesar>;
export const ProcesarPeticion = z.object({ datos: DatosProcesar.optional() });
export type ProcesarPeticion = z.infer<typeof ProcesarPeticion>;

export const RespuestasDatos = DatosProcesar.extend({
  pais: Pais.optional(),
  fechaFirma: z.iso.date().optional(),
  duracionGarantiaMeses: z.number().int().positive().optional(),
  reconoceComercio: z.enum(['si', 'no', 'no_seguro']).optional(),
  senalados: z.array(z.number().int()).min(1).max(5).optional(),
});
export type RespuestasDatos = z.infer<typeof RespuestasDatos>;
export const CompletarDatosPeticion = z.object({
  respuestas: RespuestasDatos,
  versionEsperada: z.number().int().nonnegative(),
});
export type CompletarDatosPeticion = z.infer<typeof CompletarDatosPeticion>;
export const CompletarDatosRespuesta = z.object({ caso: Caso });
export type CompletarDatosRespuesta = z.infer<typeof CompletarDatosRespuesta>;
export const EditarCartaPeticion = z.object({
  hechos: z.string().trim().min(1).max(500),
  peticion: z.string().trim().min(1).max(400),
  cartaVersion: z.number().int().positive(),
});
export type EditarCartaPeticion = z.infer<typeof EditarCartaPeticion>;
export const EditarCartaRespuesta = z.object({ caso: Caso });
export type EditarCartaRespuesta = z.infer<typeof EditarCartaRespuesta>;

export const AvisosPeticion = z.object({ correo: z.email() });
export type AvisosPeticion = z.infer<typeof AvisosPeticion>;

// La ruta responde igual aunque el correo esté mal escrito o no tenga casos (EV-44).
export const MisEnlacesPeticion = z.object({ correo: z.string().max(320) });
export type MisEnlacesPeticion = z.infer<typeof MisEnlacesPeticion>;
export const MisEnlacesRespuesta = z.object({ ok: z.literal(true) });
export type MisEnlacesRespuesta = z.infer<typeof MisEnlacesRespuesta>;

// Lista local mínima: rechaza datos personales y cualquier otro campo extra.
export const CasoGuardado = z.strictObject({
  tipo: z.enum(['reclamo', 'suscripcion']),
  id: z.string().min(21),
  titulo: z.string().max(120),
  subtipo: TipoCaso.nullable(),
  guardadoEn: z.iso.datetime(),
});
export type CasoGuardado = z.infer<typeof CasoGuardado>;
