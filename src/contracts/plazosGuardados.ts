import { z } from 'zod';
import { Moneda, Pais } from './comunes';
import { Efecto } from './caso';
import { Plazo } from './documentos';

// R8: lista cerrada de datos durables; nunca persiste foto, relato ni carta.
export const AgregadoPlazos = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{21,128}$/), pais: Pais,
  tienda: z.string().max(80).nullable(), producto: z.string().max(120).nullable(),
  monto: z.number().nullable(), moneda: Moneda.nullable(),
  fechaCompra: z.iso.date(), fechaEntrega: z.iso.date().nullable(),
  plazos: z.array(Plazo).max(4), correo: z.email().nullable(),
  cambiosCorreo: z.number().int().min(0).max(3), avisos: z.record(z.string(), Efecto),
  venceEn: z.iso.datetime(), actualizadoEn: z.iso.datetime(),
});
export type AgregadoPlazos = z.infer<typeof AgregadoPlazos>;
