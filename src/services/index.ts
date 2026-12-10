// Servicios reales (docs/spec/02-arquitectura.md, secciones 4 y 6 a 9). Paquete 3.
import type {
  AprobarYEnviar, ResponderSeguimiento, ServicioCorreo, ServicioLimites, ServicioTranscripcion, Servicios,
} from '@/contracts';
import type { Env } from '@/lib/env';
import { crearServicioPdf } from './pdf';
import { crearAlmacenUpstash } from './redis/almacen';
import { crearRepositorioRedis } from './repositorioRedis';

export { aWinAnsi, cortarLineas, crearServicioPdf } from './pdf';
export { crearAlmacenUpstash, type AlmacenRedis } from './redis/almacen';
export { crearAlmacenMemoria } from './redis/almacenMemoria';
export { crearRepositorioRedis } from './repositorioRedis';

const pendiente = (que: string): never => {
  throw new Error(`${que}: no implementado todavía (paquete 3)`);
};

/** Servicios reales: Redis, Resend, pdf-lib, ElevenLabs y límites. */
export function crearServicios(env: Env): Servicios {
  const ahora = () => new Date();
  const almacen = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });

  // Pasos 3, 5 y 6 del plan: llegan en los siguientes pull requests.
  const correo: ServicioCorreo = {
    enviar: async () => pendiente('correo.enviar'),
    cancelar: async () => pendiente('correo.cancelar'),
  };
  const transcripcion: ServicioTranscripcion = { transcribir: async () => pendiente('transcripcion.transcribir') };
  const limites: ServicioLimites = { permitir: async () => true };

  return {
    casos: crearRepositorioRedis(almacen, { ahora }),
    transcripcion,
    correo,
    pdf: crearServicioPdf(),
    limites,
    ahora,
  };
}

export const aprobarYEnviar: AprobarYEnviar = async () => pendiente('aprobarYEnviar');

export const responderSeguimiento: ResponderSeguimiento = async () => pendiente('responderSeguimiento');
