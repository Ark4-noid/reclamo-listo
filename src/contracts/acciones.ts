// Solo la carga y el contrato HTTP. La firma/verificación pertenecen a lib/accion.ts (C6).
import { z } from 'zod';

export const OpcionAccion = z.enum(['resuelto', 'sin_respuesta', 'cancelar', 'mantener']);
export type OpcionAccion = z.infer<typeof OpcionAccion>;

export const CargaAccion = z.strictObject({
  v: z.literal(1),
  t: z.enum(['caso', 'suscripcion']),
  id: z.string().regex(/^[A-Za-z0-9_-]{21,128}$/),
  a: OpcionAccion,
  exp: z.number().int().positive(),
  jti: z.string().regex(/^[A-Za-z0-9_-]{21}[AQgw]$/),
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

export const RegistroAccion = z.discriminatedUnion('estado', [
  z.strictObject({ estado: z.literal('pendiente'), opcion: OpcionAccion, desde: z.number().int().nonnegative() }),
  z.strictObject({ estado: z.literal('hecho'), opcion: OpcionAccion, destino: z.string().min(1).max(512) }),
]);
export type RegistroAccion = z.infer<typeof RegistroAccion>;

export const InspeccionAccion = z.discriminatedUnion('estado', [
  z.object({ estado: z.literal('valido'), carga: CargaAccion }),
  z.object({ estado: z.literal('vencido'), carga: CargaAccion }),
  z.object({ estado: z.literal('invalido') }),
]);
export type InspeccionAccion = z.infer<typeof InspeccionAccion>;
