// Caso, estados, transiciones e invariantes. Fuente: docs/spec/06-api-y-contratos.md, sección 1.
import { z } from 'zod';
import {
  AgenteId, AnalisisDerecho, Boleta, CanalReclamo, Carta, Escalamiento, Hechos,
  NormaId, Pais, Relato, RevisionCarta, paisDeNorma,
} from './agentes';
import { CodigoError } from './errores';

export const EstadoCaso = z.enum([
  'recibido', 'procesando', 'listo_para_aprobar',
  'enviado', 'toca_seguimiento', 'resuelto', 'escalado', 'error',
]);
export type EstadoCaso = z.infer<typeof EstadoCaso>;

export const Persona = z.object({
  nombre: z.string().min(2).max(80),
  correo: z.email(),
});
export type Persona = z.infer<typeof Persona>;

export const MIMES_BOLETA = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MIMES_AUDIO = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg'] as const;

// Lo que recibe RepositorioCasos.crear
export const NuevoCaso = z.object({
  persona: Persona,
  pais: Pais,
  relatoEscrito: z.string().min(15).max(4000).nullable(),
  boleta: z.object({ mime: z.enum(MIMES_BOLETA), bytes: z.instanceof(Uint8Array) }),
  audio: z.object({ mime: z.string(), bytes: z.instanceof(Uint8Array) }).nullable(),
}).refine(c => c.relatoEscrito !== null || c.audio !== null, 'Falta el relato');
export type NuevoCaso = z.infer<typeof NuevoCaso>;

// Registro durable de un efecto externo. Se escribe 'pendiente' ANTES de ejecutar el efecto.
export const Efecto = z.object({
  estado: z.enum(['pendiente', 'hecho', 'fallo', 'cancelado']),
  clave: z.string(),                       // clave de idempotencia enviada al proveedor
  idProveedor: z.string().nullable(),      // id del correo en Resend
  en: z.iso.datetime().nullable(),
});
export type Efecto = z.infer<typeof Efecto>;

export const Envio = z.object({
  modo: z.literal('demo'),
  cartaVersion: z.number().int(),          // versión de la carta que la persona aprobó
  para: z.email(),                         // destino efectivo, congelado al aprobar
  asunto: z.string(),
  canalMostrado: z.string().max(200).nullable(),   // canal real encontrado, solo informativo
  copiaALaPersona: z.boolean(),
  pdfSha256: z.string(),                   // huella del PDF enviado
  correo: Efecto,                          // clave: `correo:{casoId}:v{cartaVersion}`
  enviadoEn: z.iso.datetime().nullable(),
});
export type Envio = z.infer<typeof Envio>;

export const Seguimiento = z.object({
  programadoPara: z.iso.datetime(),
  aviso: Efecto.nullable(),                // clave: `aviso:{casoId}`. null = no se programa (correo no permitido)
  respuesta: z.enum(['pendiente', 'resuelto', 'sin_respuesta']),
  respondidoEn: z.iso.datetime().nullable(),
});
export type Seguimiento = z.infer<typeof Seguimiento>;

export const ErrorCaso = z.object({
  codigo: CodigoError,
  mensaje: z.string().max(300),            // texto para la persona
  agente: AgenteId.nullable(),
});
export type ErrorCaso = z.infer<typeof ErrorCaso>;

export const NormaVista = z.object({
  id: NormaId,
  cita: z.string(),                        // 'artículo 93 de la Ley Federal de Protección al Consumidor'
  resumen: z.string(),
  fuenteUrl: z.url(),
});
export type NormaVista = z.infer<typeof NormaVista>;

/** Máximo de corridas por caso. */
export const MAX_CORRIDAS = 3;

/** Sin invariantes entre campos. Para `.partial()`, `.pick()` y similares. */
export const CasoBase = z.object({
  id: z.string(),
  creadoEn: z.iso.datetime(),
  actualizadoEn: z.iso.datetime(),
  estado: EstadoCaso,
  runId: z.string().nullable(),            // corrida vigente; las escrituras de otra corrida se rechazan
  corridas: z.number().int(),              // máximo 3 por caso
  pais: Pais,
  persona: Persona,
  relatoEscrito: z.string().max(4000).nullable(),
  tieneAudio: z.boolean(),
  relato: Relato.nullable(),
  boleta: Boleta.nullable(),
  hechos: Hechos.nullable(),
  derecho: AnalisisDerecho.nullable(),
  normas: z.array(NormaVista).max(4),
  canal: CanalReclamo.nullable(),
  carta: Carta.nullable(),
  revision: RevisionCarta.nullable(),
  escalamiento: Escalamiento.nullable(),
  envio: Envio.nullable(),
  seguimiento: Seguimiento.nullable(),
  error: ErrorCaso.nullable(),
});

const MONEDA_DE_PAIS = { MX: 'MXN', CL: 'CLP' } as const;

/** Estados en los que el reclamo ya salió. */
export const ESTADOS_ENVIADOS: readonly EstadoCaso[] = ['enviado', 'toca_seguimiento', 'resuelto', 'escalado'];

/** `listo_para_aprobar` o posterior: hay carta, y el PDF está disponible. */
export const ESTADOS_CON_CARTA: readonly EstadoCaso[] = ['listo_para_aprobar', ...ESTADOS_ENVIADOS];

export const Caso = CasoBase.superRefine((caso, ctx) => {
  const exigir = (campo: keyof typeof caso, motivo: string) => {
    if (caso[campo] === null) {
      ctx.addIssue({ code: 'custom', path: [campo], message: `${String(campo)} no puede ser nulo ${motivo}` });
    }
  };

  // Toda norma de `derecho`, `carta.normasCitadas` y `normas` pertenece a `caso.pais`.
  const normasUsadas: { id: NormaId; path: (string | number)[] }[] = [];
  if (caso.derecho) {
    if (caso.derecho.normaPrincipal) normasUsadas.push({ id: caso.derecho.normaPrincipal, path: ['derecho', 'normaPrincipal'] });
    caso.derecho.normasApoyo.forEach((id, i) => normasUsadas.push({ id, path: ['derecho', 'normasApoyo', i] }));
  }
  caso.carta?.normasCitadas.forEach((id, i) => normasUsadas.push({ id, path: ['carta', 'normasCitadas', i] }));
  caso.normas.forEach((n, i) => normasUsadas.push({ id: n.id, path: ['normas', i, 'id'] }));
  for (const { id, path } of normasUsadas) {
    if (paisDeNorma(id) !== caso.pais) {
      ctx.addIssue({ code: 'custom', path, message: `La norma ${id} no pertenece a ${caso.pais}` });
    }
  }

  // carta.normasCitadas ⊆ {derecho.normaPrincipal} ∪ derecho.normasApoyo
  if (caso.carta && caso.derecho) {
    const permitidas = new Set<NormaId>(caso.derecho.normasApoyo);
    if (caso.derecho.normaPrincipal) permitidas.add(caso.derecho.normaPrincipal);
    caso.carta.normasCitadas.forEach((id, i) => {
      if (!permitidas.has(id)) {
        ctx.addIssue({ code: 'custom', path: ['carta', 'normasCitadas', i], message: `La carta cita ${id}, que no está en el análisis` });
      }
    });
  }

  // estado ∈ {enviado, toca_seguimiento, resuelto, escalado} ⇒ envio y seguimiento no nulos y correo hecho
  if (ESTADOS_ENVIADOS.includes(caso.estado)) {
    exigir('envio', `en estado ${caso.estado}`);
    exigir('seguimiento', `en estado ${caso.estado}`);
    if (caso.envio && caso.envio.correo.estado !== 'hecho') {
      ctx.addIssue({ code: 'custom', path: ['envio', 'correo', 'estado'], message: `En estado ${caso.estado} el correo debe estar hecho` });
    }
  }

  // estado = listo_para_aprobar ⇒ hechos, derecho, canal, carta y escalamiento no nulos.
  // Se exige también en los estados posteriores: no se llega a ellos sin pasar por aquí.
  if (ESTADOS_CON_CARTA.includes(caso.estado)) {
    for (const campo of ['hechos', 'derecho', 'canal', 'carta', 'escalamiento'] as const) {
      exigir(campo, `en estado ${caso.estado}`);
    }
  }

  // hechos.moneda corresponde al país
  if (caso.hechos) {
    if (caso.hechos.pais !== caso.pais) {
      ctx.addIssue({ code: 'custom', path: ['hechos', 'pais'], message: 'hechos.pais no coincide con el país del caso' });
    }
    if (caso.hechos.moneda !== MONEDA_DE_PAIS[caso.pais]) {
      ctx.addIssue({ code: 'custom', path: ['hechos', 'moneda'], message: `La moneda de ${caso.pais} es ${MONEDA_DE_PAIS[caso.pais]}` });
    }
  }
});
export type Caso = z.infer<typeof Caso>;

// Para el panel de Deska. Sin datos personales ni carta.
export const ResumenCaso = z.object({
  id: z.string(),
  estado: EstadoCaso,
  estadoTexto: z.string(),                 // 'Enviado. Te recordamos revisar el 18 de diciembre'
  pais: Pais,
  tienda: z.string().nullable(),
  producto: z.string().nullable(),
  creadoEn: z.iso.datetime(),
  enviadoEn: z.iso.datetime().nullable(),
  seguimientoEl: z.iso.datetime().nullable(),
  url: z.url(),
});
export type ResumenCaso = z.infer<typeof ResumenCaso>;

/**
 * Tabla única de transiciones. `RepositorioCasos.guardar` rechaza cualquier otra.
 *
 * | De                         | A                          | Quién                                        |
 * | recibido                   | procesando                 | Ruta procesar, al adquirir el candado        |
 * | error                      | procesando                 | Ruta procesar (reintento), si corridas < 3   |
 * | procesando                 | listo_para_aprobar, error  | Orquestador de la corrida vigente            |
 * | listo_para_aprobar         | enviado                    | Mensajero                                    |
 * | enviado                    | toca_seguimiento           | Lectura del caso, cuando llega la fecha      |
 * | enviado, toca_seguimiento  | resuelto, escalado         | La persona                                   |
 */
export const TRANSICIONES: Readonly<Record<EstadoCaso, readonly EstadoCaso[]>> = {
  recibido: ['procesando'],
  procesando: ['listo_para_aprobar', 'error'],
  error: ['procesando'],
  listo_para_aprobar: ['enviado'],
  enviado: ['toca_seguimiento', 'resuelto', 'escalado'],
  toca_seguimiento: ['resuelto', 'escalado'],
  resuelto: [],
  escalado: [],
};

export function puedeTransicionar(de: EstadoCaso, a: EstadoCaso): boolean {
  return TRANSICIONES[de].includes(a);
}
