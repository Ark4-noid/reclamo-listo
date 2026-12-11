import { z } from 'zod';
import { Moneda, Pais } from './comunes';
import { Efecto } from './caso';
import { Plazo } from './documentos';

// Copia congelada de un aviso de plazo en su primer intento: los reintentos reenvían exactamente esto
// con la misma clave de idempotencia (el proveedor rechaza una clave con otro contenido).
export const EnvioAviso = z.object({
  para: z.email(), cc: z.email().nullable(), asunto: z.string().max(200),
  texto: z.string().max(8000), html: z.string().max(16000).nullable(),
});
export type EnvioAviso = z.infer<typeof EnvioAviso>;
export const EfectoAviso = Efecto.extend({ envio: EnvioAviso.optional() });
export type EfectoAviso = z.infer<typeof EfectoAviso>;

// R8: lista cerrada de datos durables; nunca persiste foto, relato ni carta.
export const AgregadoPlazos = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{21,128}$/), pais: Pais,
  tienda: z.string().max(80).nullable(), producto: z.string().max(120).nullable(),
  monto: z.number().nullable(), moneda: Moneda.nullable(),
  fechaCompra: z.iso.date(), fechaEntrega: z.iso.date().nullable(),
  plazos: z.array(Plazo).max(4), correo: z.email().nullable(),
  cambiosCorreo: z.number().int().min(0).max(3), avisos: z.record(z.string(), EfectoAviso),
  venceEn: z.iso.datetime(), actualizadoEn: z.iso.datetime(),
});
export type AgregadoPlazos = z.infer<typeof AgregadoPlazos>;
