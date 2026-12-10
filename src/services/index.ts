// Archivo de arranque. Lo implementa el paquete 3 (docs/spec/02-arquitectura.md, secciones 4 y 6 a 9).
import type { AprobarYEnviar, ResponderSeguimiento, Servicios } from '@/contracts';
import type { Env } from '@/lib/env';

/** Servicios reales: Redis, Resend, pdf-lib, ElevenLabs y límites. */
export function crearServicios(_env: Env): Servicios {
  void _env;
  throw new Error('crearServicios: no implementado (paquete 3)');
}

export const aprobarYEnviar: AprobarYEnviar = async () => {
  throw new Error('aprobarYEnviar: no implementado (paquete 3)');
};

export const responderSeguimiento: ResponderSeguimiento = async () => {
  throw new Error('responderSeguimiento: no implementado (paquete 3)');
};
