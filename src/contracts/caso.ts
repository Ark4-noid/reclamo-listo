// Caso, estados, transiciones e invariantes. Fuente: docs/spec/06-api-y-contratos.md, sección 1.
import { z } from 'zod';
import {
  AgenteId, AnalisisDerecho, Boleta, CanalReclamo, Carta, Escalamiento, Hechos,
  NormaId, Pais, Relato, RevisionCarta, paisDeNorma,
} from './agentes';
import { CodigoError } from './errores';
import { Clasificacion, Cobro, Plazo, Vuelo } from './documentos';
import { MAX_ENVIOS_DATOS, RespuestasDatosGuardadas } from './datos';

export const TipoCaso = z.enum(['defecto', 'retracto', 'plazos', 'vuelo', 'cobro']);
export type TipoCaso = z.infer<typeof TipoCaso>;

export const EstadoCaso = z.enum([
  'recibido', 'procesando', 'listo_para_aprobar',
  'enviado', 'toca_seguimiento', 'resuelto', 'escalado', 'error', 'plazos_guardados',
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
  tipo: TipoCaso.default('defecto'),
  persona: Persona.nullable(),
  pais: Pais.nullable(),
  relatoEscrito: z.string().min(15).max(4000).nullable(),
  boleta: z.object({ mime: z.enum(MIMES_BOLETA), bytes: z.instanceof(Uint8Array) }),
  audio: z.object({ mime: z.string(), bytes: z.instanceof(Uint8Array) }).nullable(),
}).refine(c => c.tipo === 'plazos' || c.relatoEscrito !== null || c.audio !== null, 'Falta el relato');
// Es una entrada: los productores antiguos pueden omitir los valores por defecto.
export type NuevoCaso = z.input<typeof NuevoCaso>;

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
  // Foto del envío: nunca cambia entre intentos, aunque cambie el cuerpo de la petición.
  persona: Persona.nullable().default(null),
  pais: Pais.nullable().default(null),
  carta: Carta.nullable().default(null),
  pdfBase64: z.string().nullable().default(null),
});
export type Envio = z.infer<typeof Envio>;

export const Seguimiento = z.object({
  programadoPara: z.iso.datetime(),
  aviso: Efecto.nullable(),                // clave: `aviso:{casoId}`. null = no se programa (correo no permitido)
  // `no_sirve`: la empresa respondió, pero la respuesta no resuelve el problema. También escala.
  respuesta: z.enum(['pendiente', 'resuelto', 'sin_respuesta', 'no_sirve']),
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
  tipo: TipoCaso.default('defecto'),
  pais: Pais.nullable().default(null),
  respuestas: RespuestasDatosGuardadas.strip().default({}),
  versionDatos: z.number().int().nonnegative().default(0),
  enviosDatos: z.number().int().min(0).max(MAX_ENVIOS_DATOS).default(0),
  versionDatosProcesada: z.number().int().nonnegative().default(0),
  persona: Persona.nullable().default(null),
  clasificacion: Clasificacion.nullable().default(null),
  plazos: z.array(Plazo).max(4).default([]),
  vuelo: Vuelo.nullable().default(null),
  cobro: Cobro.nullable().default(null),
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
  caso.plazos.forEach((p, i) => normasUsadas.push({ id: p.norma, path: ['plazos', i, 'norma'] }));
  caso.derecho?.plazos?.forEach((p, i) => normasUsadas.push({ id: p.norma, path: ['derecho', 'plazos', i, 'norma'] }));
  caso.vuelo?.compensacion?.normas.forEach((id, i) => normasUsadas.push({ id, path: ['vuelo', 'compensacion', 'normas', i] }));
  for (const { id, path } of normasUsadas) {
    if (caso.pais !== null && paisDeNorma(id) !== caso.pais) {
      ctx.addIssue({ code: 'custom', path, message: `La norma ${id} no pertenece a ${caso.pais}` });
    }
    if (caso.tipo === 'vuelo' && !id.startsWith('mx-lac')) {
      ctx.addIssue({ code: 'custom', path, message: 'Un vuelo solo cita normas de aviación de México' });
    }
    if (caso.tipo === 'cobro' && caso.cobro?.via === 'banco'
      && !id.startsWith('cl-ley20009') && !id.startsWith('mx-ltosf')) {
      ctx.addIssue({ code: 'custom', path, message: 'La vía banco solo cita normas de aclaración bancaria del país' });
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
    exigir('persona', `en estado ${caso.estado}`);
    exigir('pais', `en estado ${caso.estado}`);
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
  if (caso.hechos && caso.pais !== null) {
    if (caso.hechos.pais !== caso.pais) {
      ctx.addIssue({ code: 'custom', path: ['hechos', 'pais'], message: 'hechos.pais no coincide con el país del caso' });
    }
    if (caso.hechos.moneda !== MONEDA_DE_PAIS[caso.pais]) {
      ctx.addIssue({ code: 'custom', path: ['hechos', 'moneda'], message: `La moneda de ${caso.pais} es ${MONEDA_DE_PAIS[caso.pais]}` });
    }
  }
  if (caso.estado === 'plazos_guardados' && caso.tipo !== 'plazos') {
    ctx.addIssue({ code: 'custom', path: ['tipo'], message: 'plazos_guardados exige tipo plazos' });
  }
});
export type Caso = z.infer<typeof Caso>;

/** Único punto de entrada de un registro persistido, tanto JSON como objeto ya leído. */
export function decodificarCaso(json: unknown): Caso {
  const datos: unknown = typeof json === 'string' ? JSON.parse(json) : json;
  if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) return Caso.parse(datos);
  return Caso.parse({
    runId: null, pais: null, persona: null, clasificacion: null, relatoEscrito: null,
    relato: null, boleta: null, hechos: null, derecho: null, canal: null, carta: null,
    revision: null, escalamiento: null, envio: null, seguimiento: null, error: null,
    ...datos,
  });
}

// Para el panel de Deska. Sin datos personales ni carta.
export const ResumenCaso = z.object({
  id: z.string(),
  estado: EstadoCaso,
  estadoTexto: z.string(),                 // 'Enviado. Te recordamos revisar el 18 de diciembre'
  pais: Pais.nullable(),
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
  procesando: ['listo_para_aprobar', 'plazos_guardados', 'error'],
  plazos_guardados: ['procesando'],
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
