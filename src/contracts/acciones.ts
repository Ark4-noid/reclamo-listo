// Solo la carga y el contrato HTTP. La firma/verificación pertenecen a lib/accion.ts (C6).
import { z } from 'zod';

export const OpcionAccion = z.enum(['resuelto', 'sin_respuesta', 'cancelar', 'mantener']);
export type OpcionAccion = z.infer<typeof OpcionAccion>;

export const CargaAccion = z.strictObject({
  v: z.literal(1),
  t: z.enum(['caso', 'suscripcion']),
  id: z.string().min(1),
  a: OpcionAccion,
  exp: z.number().int(),
  jti: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
}).refine(c => c.t === 'caso'
  ? c.a === 'resuelto' || c.a === 'sin_respuesta'
  : c.a === 'cancelar' || c.a === 'mantener', {
  path: ['a'], message: 'La acción no corresponde al tipo de caso',
});
export type CargaAccion = z.infer<typeof CargaAccion>;

export const AccionPeticion = z.object({
  token: z.string().min(1).max(299),
  opcion: OpcionAccion.optional(),
});
export type AccionPeticion = z.infer<typeof AccionPeticion>;
export const AccionRespuesta = z.object({ destino: z.string().min(1) });
export type AccionRespuesta = z.infer<typeof AccionRespuesta>;
