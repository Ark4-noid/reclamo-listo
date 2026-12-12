// Esquemas y firmas de los agentes. Fuente: docs/spec/03-agentes.md (secciones 2 y 3)
// y docs/spec/04-base-legal.md (sección 4).
import { z } from 'zod';
import type { EventoNuevo } from './eventos';
import type { Servicios } from './servicios';
import { Moneda, NormaId, Pais } from './comunes';
import { Plazo } from './documentos';

export { Moneda, NormaId, Pais } from './comunes';

/** 'AAAA-MM-DD' */
export const Fecha = z.iso.date();
export type Fecha = z.infer<typeof Fecha>;

export const Peticion = z.enum(['cambio', 'devolucion_dinero', 'reparacion']);
export type Peticion = z.infer<typeof Peticion>;

export const Problema = z.enum([
  'no_funciona', 'falla_intermitente', 'llego_danado',
  'distinto_a_lo_ofrecido', 'incompleto', 'otro',
]);
export type Problema = z.infer<typeof Problema>;

export const AgenteId = z.enum([
  'coordinador', 'escucha', 'lector', 'derechos', 'detective', 'redactor', 'revisor',
]);
export type AgenteId = z.infer<typeof AgenteId>;

export const Escenario = z.enum(['dentro_de_plazo', 'revisar_garantia', 'fuera_de_alcance', 'retracto']);
export type Escenario = z.infer<typeof Escenario>;

/** País al que pertenece una norma, según el prefijo de su id. */
export function paisDeNorma(id: NormaId): Pais {
  return id.startsWith('mx-') ? 'MX' : 'CL';
}

export const Relato = z.object({
  transcripcion: z.string().min(1).max(4000),
  resumen: z.string().max(400),
  producto: z.string().max(120).nullable(),
  problema: Problema,
  problemaDetalle: z.string().max(300),                  // hechos, sin adjetivos
  fechaCompraDicha: Fecha.nullable(),
  fechaRecepcionDicha: Fecha.nullable(),
  fechaFallaDicha: Fecha.nullable(),
  peticion: Peticion.nullable(),                         // null = no lo dijo
  gestionesPrevias: z.string().max(300).nullable(),
  ofrecidoConGarantia: z.boolean().nullable(),           // menciona póliza o garantía de la tienda o del fabricante
  intencion: z.enum(['reclamar_falla', 'arrepentirse', 'sin_relato']).optional(),
});
export type Relato = z.infer<typeof Relato>;

export const Boleta = z.object({
  legible: z.boolean(),
  tienda: z.string().max(120).nullable(),
  razonSocial: z.string().max(160).nullable(),
  fechaCompra: Fecha.nullable(),
  fechaEntrega: Fecha.nullable(),                        // si el comprobante la indica
  folio: z.string().max(60).nullable(),
  moneda: Moneda.nullable(),
  total: z.number().nonnegative().nullable(),
  items: z.array(z.object({
    descripcion: z.string().max(160),
    precio: z.number().nonnegative().nullable(),
  })).max(20),
  mencionaGarantia: z.boolean(),
  paisDetectado: Pais.nullable(),
  confianza: z.enum(['alta', 'media', 'baja']),
  observaciones: z.string().max(300).nullable(),
  canalCompra: z.enum(['a_distancia', 'tienda', 'desconocido']).optional(),
  ofrecidoConGarantia: z.boolean().nullable().optional(),
  sinConfirmacionEscrita: z.boolean().optional(),
});
export type Boleta = z.infer<typeof Boleta>;

export const Hechos = z.object({
  pais: Pais,
  tienda: z.string().max(120),
  producto: z.string().max(160),
  precio: z.number().nonnegative().nullable(),
  moneda: Moneda,
  fechaCompra: Fecha,
  fechaRecepcion: Fecha,                                 // si no se sabe, igual a fechaCompra
  fechaRecepcionSupuesta: z.boolean(),
  fechaFalla: Fecha.nullable(),
  folio: z.string().max(60).nullable(),
  problema: Problema,
  problemaDetalle: z.string().max(300),
  peticion: Peticion.nullable(),
  gestionesPrevias: z.string().max(300).nullable(),
  ofrecidoConGarantia: z.boolean().nullable(),
  discrepancias: z.array(z.string().max(200)).max(5),
});
export type Hechos = z.infer<typeof Hechos>;

/** Sin invariantes. Sirve como esquema de salida para un modelo (`generateObject`) o para `.omit()`. */
export const AnalisisDerechoBase = z.object({
  escenario: Escenario,
  motivoFueraDeAlcance: z.string().max(300).nullable(),
  normaPrincipal: NormaId.nullable(),
  normasApoyo: z.array(NormaId).max(3),
  fechaLimite: Fecha.nullable(),
  diasRestantes: z.number().int().nullable(),
  opciones: z.array(Peticion).max(3),
  peticionRecomendada: Peticion,
  explicacionSimple: z.string().max(400),
  advertencias: z.array(z.string().max(200)).max(3),
  origen: z.enum(['agente', 'reglas']),                  // 'reglas' = análisis determinista de respaldo
  plazos: z.array(Plazo).max(4).optional(),
});

export const AnalisisDerecho = AnalisisDerechoBase.superRefine((d, ctx) => {
  if (d.escenario === 'dentro_de_plazo' || d.escenario === 'retracto') {
    if (d.normaPrincipal === null) {
      ctx.addIssue({ code: 'custom', path: ['normaPrincipal'], message: 'dentro_de_plazo exige normaPrincipal' });
    }
    if (d.fechaLimite === null) {
      ctx.addIssue({ code: 'custom', path: ['fechaLimite'], message: 'dentro_de_plazo exige fechaLimite' });
    }
  } else if (d.fechaLimite !== null) {
    ctx.addIssue({ code: 'custom', path: ['fechaLimite'], message: 'Solo dentro_de_plazo lleva fechaLimite' });
  }
  if (d.escenario === 'fuera_de_alcance' && (d.normaPrincipal !== null || d.normasApoyo.length > 0)) {
    ctx.addIssue({ code: 'custom', path: ['normaPrincipal'], message: 'fuera_de_alcance no lleva normas' });
  }
});
export type AnalisisDerecho = z.infer<typeof AnalisisDerecho>;

/** Sin invariantes. Sirve como esquema de salida para un modelo (`generateObject`) o para `.omit()`. */
export const CanalReclamoBase = z.object({
  tipo: z.enum(['correo', 'formulario', 'no_encontrado']),
  correo: z.email().nullable(),
  urlFormulario: z.url().nullable(),
  nombreCanal: z.string().max(120).nullable(),
  fuenteUrl: z.url().nullable(),
  fuenteTitulo: z.string().max(200).nullable(),
  verificado: z.boolean(),                               // lo fija el código
  origen: z.enum(['busqueda', 'directorio', 'ninguno']), // lo fija el código
  descartados: z.array(z.object({                        // candidatos que no pasaron la verificación
    valor: z.string().max(200),
    motivo: z.string().max(160),
  })).max(3),
  notas: z.string().max(300).nullable(),
});

export const CanalReclamo = CanalReclamoBase.superRefine((c, ctx) => {
  if (c.tipo === 'correo' && c.correo === null) {
    ctx.addIssue({ code: 'custom', path: ['correo'], message: 'Un canal de tipo correo exige correo' });
  }
  if (c.tipo === 'formulario' && c.urlFormulario === null) {
    ctx.addIssue({ code: 'custom', path: ['urlFormulario'], message: 'Un canal de tipo formulario exige urlFormulario' });
  }
  if (c.tipo === 'no_encontrado') {
    if (c.correo !== null || c.urlFormulario !== null) {
      ctx.addIssue({ code: 'custom', path: ['tipo'], message: 'no_encontrado no lleva correo ni urlFormulario' });
    }
    if (c.verificado) {
      ctx.addIssue({ code: 'custom', path: ['verificado'], message: 'no_encontrado no puede estar verificado' });
    }
    if (c.origen !== 'ninguno') {
      ctx.addIssue({ code: 'custom', path: ['origen'], message: 'no_encontrado exige origen ninguno' });
    }
  }
});
export type CanalReclamo = z.infer<typeof CanalReclamo>;

export const PlazoRespuestaCarta = z.object({
  dias: z.number().int().min(1).max(365),
  unidad: z.enum(['habiles', 'naturales']),
});
export type PlazoRespuestaCarta = z.infer<typeof PlazoRespuestaCarta>;

export const Carta = z.object({
  asunto: z.string().max(120),
  destinatario: z.string().max(160),
  bloqueCompra: z.string().max(400),                     // lo arma el código, no el modelo
  bloqueLey: z.string().max(900).nullable(),             // lo arma el código, no el modelo
  parrafoFalla: z.string().max(500),                     // modelo o plantilla
  parrafoPeticion: z.string().max(400),                  // modelo o plantilla
  plazoRespuestaDiasHabiles: z.literal(5),               // plazo que la persona SOLICITA; no es un plazo legal
  plazoRespuesta: PlazoRespuestaCarta.optional(),        // declared by the module; absent on legacy letters
  normasCitadas: z.array(NormaId).max(4),
  version: z.number().int().min(1),
  fecha: Fecha,                                          // fecha de la carta: la fija el código al generar esta versión y no cambia
  origen: z.enum(['redactor', 'plantilla']),
  editadaPorLaPersona: z.boolean().optional(),
});
export type Carta = z.infer<typeof Carta>;

export const ProblemaCarta = z.object({
  tipo: z.enum([
    'tono', 'acusacion', 'amenaza', 'dato_incorrecto', 'dato_contradictorio',
    'cita_no_respaldada', 'peticion_confusa', 'largo', 'dato_personal_de_mas',
  ]),
  detalle: z.string().max(240),
  fragmento: z.string().max(240).nullable(),
  origen: z.enum(['codigo', 'revisor']),
});
export type ProblemaCarta = z.infer<typeof ProblemaCarta>;

export const RevisionCarta = z.object({
  aprobada: z.boolean(),
  problemas: z.array(ProblemaCarta).max(8),
  indicaciones: z.string().max(500).nullable(),
});
export type RevisionCarta = z.infer<typeof RevisionCarta>;

export const Escalamiento = z.object({                   // todo por plantilla, sin modelo
  organismo: z.enum(['PROFECO', 'SERNAC', 'CONDUSEF']),
  via: z.enum(['concilianet', 'telefono_consumidor', 'sernac_portal', 'condusef_portal']),
  portalNombre: z.string().max(80),
  portalUrl: z.url().nullable(),
  texto: z.string().max(2500),
  documentos: z.array(z.string().max(120)).max(6),
  pasos: z.array(z.string().max(200)).max(6),
});
export type Escalamiento = z.infer<typeof Escalamiento>;

// ---------------------------------------------------------------------------
// Base legal (04-base-legal.md, sección 4). Los datos viven en src/legal (paquete 1).
// ---------------------------------------------------------------------------

export type Norma = {
  id: NormaId;
  pais: Pais;
  ley: string;                 // 'Ley Federal de Protección al Consumidor' | 'Ley N.º 19.496'
  articulo: string;            // 'artículo 92 TER'
  cita: string;                // 'artículo 92 TER de la Ley Federal de Protección al Consumidor'
  resumen: string;             // la paráfrasis de las tablas
  escenarios: Exclude<Escenario, 'fuera_de_alcance'>[];   // dónde se puede citar
  cuandoUsar: string;          // condición en una frase
  requiere: 'garantia_ofrecida' | null;                     // mx-art77
  fuenteUrl: string;
  verificadoEl: Fecha;
};

export type ReglaPlazo = 'reclamo_art93_mx' | 'garantia_legal_cl';

export type EntradaPlazo = {
  regla: ReglaPlazo;
  fechaRecepcion: Fecha;
  fechaComprobante: Fecha;
  peticion: Peticion;
};

export type ResultadoPlazo = {
  desde: Fecha;
  fechaLimite: Fecha;
  diasRestantes: number;
  vencido: boolean;
};

export type CalcularPlazo = (e: EntradaPlazo, hoy: Fecha) => ResultadoPlazo;
export type NormasDe = (pais: Pais) => Norma[];

export type TiendaConocida = {
  pais: Pais;
  nombres: string[];                 // variantes para reconocerla en la boleta
  dominios: string[];                // dominios oficiales permitidos
  respaldo: { tipo: 'correo'; correo: string; nombreCanal: string; fuenteUrl: string; verificadoEl: Fecha } | null;
  concilianet: boolean;              // solo México
};

// ---------------------------------------------------------------------------
// Firmas (03-agentes.md, sección 3)
// ---------------------------------------------------------------------------

export type Audio = { mime: string; bytes: Uint8Array };
export type Imagen = { mime: string; bytes: Uint8Array };

export type Contexto = {
  deps: Servicios;
  hoy: Fecha;
  /** Requested reply time declared by the module, copied by the integrator. */
  plazoRespuesta?: PlazoRespuestaCarta;
  signal: AbortSignal;                                   // se aborta al agotarse el presupuesto
  emitir: (e: EventoNuevo) => Promise<void>;             // no lanza: si la corrida es obsoleta, ignora
};

export type Escucha = (e: { audio: Audio | null; relatoEscrito: string | null; pais: Pais }, c: Contexto) => Promise<Relato>;
export type Lector = (e: { imagen: Imagen; pais: Pais }, c: Contexto) => Promise<Boleta>;
export type Cruce = (e: { relato: Relato; boleta: Boleta; pais: Pais }, c: Contexto) => Promise<Hechos>;
export type Derechos = (e: { hechos: Hechos }, c: Contexto) => Promise<AnalisisDerecho>;
export type Detective = (e: { tienda: string; razonSocial: string | null; pais: Pais }, c: Contexto) => Promise<CanalReclamo>;
export type Redactor = (
  e: { hechos: Hechos; derecho: AnalisisDerecho; normas: Norma[]; nombre: string; version: number; correccion: RevisionCarta | null },
  c: Contexto,
) => Promise<Carta>;
export type Revisor = (e: { carta: Carta; hechos: Hechos; normas: Norma[] }, c: Contexto) => Promise<RevisionCarta>;

// Código puro (sin modelo)
export type ValidarCarta = (carta: Carta, hechos: Hechos, normas: Norma[], hoy: Fecha) => ProblemaCarta[];
// `hoy` es la fecha de la corrida: pasa a `Carta.fecha`, que es obligatoria.
export type CartaDePlantilla = (e: { hechos: Hechos; derecho: AnalisisDerecho; normas: Norma[]; nombre: string; version: number; hoy: Fecha }) => Carta;
export type AnalisisPorReglas = (hechos: Hechos, hoy: Fecha) => AnalisisDerecho;
/** Por qué se escala: la empresa no respondió, o respondió y la respuesta no resuelve el problema. */
export type RespuestaEmpresa = 'sin_respuesta' | 'no_sirve';
export type ArmarEscalamiento = (e: {
  hechos: Hechos; derecho: AnalisisDerecho; normas: Norma[]; nombre: string; hoy: Fecha; respuesta?: RespuestaEmpresa;
}) => Escalamiento;
