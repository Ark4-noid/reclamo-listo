// Eventos de la corrida. Fuente: docs/spec/06-api-y-contratos.md, sección 2.
import { z } from 'zod';
import { AgenteId } from './agentes';
import { EstadoCaso } from './caso';
import { CodigoError } from './errores';
import { Clasificacion, Plazo } from './documentos';

export { AgenteId };

export const Herramienta = z.enum([
  'transcribir', 'ver_imagen', 'consultar_ley', 'calcular_plazo',
  'buscar_web', 'leer_pagina', 'directorio', 'escribir', 'validar', 'revisar',
  'calcular_compensacion', 'detectar_anomalias',
]);
export type Herramienta = z.infer<typeof Herramienta>;

const Base = { seq: z.number().int().nonnegative(), ts: z.iso.datetime(), runId: z.string() };

export const EventoCaso = z.discriminatedUnion('tipo', [
  z.object({ ...Base, tipo: z.literal('caso.estado'), estado: EstadoCaso }),
  z.object({ ...Base, tipo: z.literal('agente.inicio'), agente: AgenteId, texto: z.string().max(120) }),
  z.object({
    ...Base, tipo: z.literal('agente.paso'), agente: AgenteId, texto: z.string().max(160),
    herramienta: Herramienta.nullable(),
    enlace: z.url().nullable(),
  }),
  z.object({
    ...Base, tipo: z.literal('agente.resultado'), agente: AgenteId,
    texto: z.string().max(200),
    datos: z.array(z.object({ etiqueta: z.string().max(40), valor: z.string().max(160) })).max(6),
  }),
  z.object({ ...Base, tipo: z.literal('agente.mensaje'), de: AgenteId, para: AgenteId, texto: z.string().max(240) }),
  z.object({ ...Base, tipo: z.literal('agente.error'), agente: AgenteId, texto: z.string().max(200), seRecupera: z.boolean() }),
  z.object({ ...Base, tipo: z.literal('caso.listo') }),
  z.object({ ...Base, tipo: z.literal('entrada.clasificada'), clasificacion: Clasificacion }),
  z.object({ ...Base, tipo: z.literal('caso.plazos_guardados'), plazos: z.array(Plazo).max(4) }),
  z.object({ ...Base, tipo: z.literal('caso.error'), codigo: CodigoError, texto: z.string().max(300) }),
]);
export type EventoCaso = z.infer<typeof EventoCaso>;

export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// Lo que emite el orquestador: sin seq, ts ni runId, que los pone el repositorio.
export type EventoNuevo = DistributiveOmit<EventoCaso, 'seq' | 'ts' | 'runId'>;

export type TipoEvento = EventoCaso['tipo'];
