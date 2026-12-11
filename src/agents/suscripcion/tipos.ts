// Los dos agentes con modelo de «Cancela a tiempo». El orquestador los recibe ya armados;
// en las pruebas son funciones simuladas. Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 4.
import type { Archivo, CanalCancelacion, EventoNuevo, Fecha, LecturaSuscripcion } from '@/contracts';

export type ContextoSuscripcion = {
  /** Fecha de México (`hoyEn('MX', deps.ahora())`). */
  hoy: Fecha;
  /** Se aborta al agotarse el tope del agente o el presupuesto de la corrida. */
  signal: AbortSignal;
  /** No lanza: si la corrida es obsoleta o el agente ya venció, el evento se ignora. */
  emitir: (e: EventoNuevo) => Promise<void>;
};

/** Lee la captura. Emite su paso `ver_imagen`. */
export type LectorSuscripcion = (e: { captura: Archivo }, c: ContextoSuscripcion) => Promise<LecturaSuscripcion>;

/**
 * Busca dónde se cancela. Recibe el nombre ya saneado por el cruce. Emite sus pasos `directorio` y
 * `leer_pagina`. Devuelve el canal ya comprobado contra lo que leyó; si no confirma nada, el respaldo.
 */
export type DetectiveSuscripcion = (e: { servicio: string }, c: ContextoSuscripcion) => Promise<CanalCancelacion>;

export type AgentesSuscripcion = { lector: LectorSuscripcion; detective: DetectiveSuscripcion };
