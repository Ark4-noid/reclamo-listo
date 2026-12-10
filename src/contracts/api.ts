// Peticiones y respuestas de las rutas. Fuente: docs/spec/06-api-y-contratos.md, sección 3.
import { z } from 'zod';
import { Pais, ProblemaCarta } from './agentes';
import { Caso, MIMES_AUDIO, MIMES_BOLETA } from './caso';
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
