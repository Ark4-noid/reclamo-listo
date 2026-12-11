import { z } from 'zod';
import { Pais } from './comunes';
import { CausaVuelo, EleccionVuelo, PrecioBoleto } from './documentos';

/** Respuestas JSON acumulables de R17. Los archivos se reciben por las rutas multipart. */
export const RespuestasDatos = z.strictObject({
  intencion: z.enum(['solo_guardar', 'arrepentirse']).optional(),
  pais: Pais.optional(),
  canalCompra: z.enum(['a_distancia', 'tienda', 'desconocido']).optional(),
  fechaEntrega: z.iso.date().optional(),
  fechaFirma: z.iso.date().optional(),
  duracionGarantiaMeses: z.number().int().positive().optional(),
  sinConfirmacionEscrita: z.boolean().optional(),
  relato: z.string().trim().min(15).max(4000).optional(),
  tipoVuelo: z.enum(['retraso', 'cancelacion']).optional(),
  fechaVuelo: z.iso.date().optional(),
  precioBoleto: PrecioBoleto.optional(),
  minutosRetraso: z.number().int().nonnegative().optional(),
  causa: CausaVuelo.optional(),
  eleccion: EleccionVuelo.optional(),
  reconoceComercio: z.enum(['si', 'no', 'no_seguro']).optional(),
  senalados: z.array(z.number().int()).min(1).max(5).optional(),
});
export type RespuestasDatos = z.infer<typeof RespuestasDatos>;
/** Input keeps its minimum length; redaction may legitimately leave a shorter stored text. */
export const RespuestasDatosGuardadas = RespuestasDatos.extend({ relato: z.string().trim().max(4000).optional() });
export const MAX_ENVIOS_DATOS = 8;

export const CompletarDatosPeticion = z.object({
  respuestas: RespuestasDatos,
  versionEsperada: z.number().int().nonnegative(),
});
export type CompletarDatosPeticion = z.infer<typeof CompletarDatosPeticion>;
