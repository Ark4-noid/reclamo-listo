// Servicios reales (docs/spec/02-arquitectura.md, secciones 4 y 6 a 9). Paquete 3.
import type { AprobarYEnviar, Servicios } from '@/contracts';
import { obtenerEnvReal, type Env } from '@/lib/env';
import { crearClienteResend, crearCorreoResend } from './correo';
import { crearLimiteLectura, crearLimitesRedis } from './limites';
import { crearMensajero, type OpcionesMensajero } from './mensajero';
import { crearServicioPdf } from './pdf';
import { crearAlmacenUpstash } from './redis/almacen';
import { crearRepositorioRedis } from './repositorioRedis';
import { crearTranscripcionElevenLabs } from './transcripcion';
import { crearRepositorioIndiceCorreo } from './indiceCorreo';

export { crearCorreoResend, destinosPermitidos, ErrorResend, type ClienteResend } from './correo';
export { LIMITE_LECTURA_POR_MINUTO, LIMITE_POR_HORA, crearLimiteLectura, crearLimitesRedis } from './limites';
export { resumenDeCaso } from './resumen';
export { crearMensajero, cuerpoAviso, cuerpoCarta, pasosDe, type OpcionesMensajero } from './mensajero';
export { aWinAnsi, cortarLineas, crearServicioPdf } from './pdf';
export { crearAlmacenUpstash, type AlmacenRedis } from './redis/almacen';
export { crearAlmacenMemoria } from './redis/almacenMemoria';
export { crearRepositorioRedis } from './repositorioRedis';
export { crearRepositorioIndiceCorreo, huellaCorreo, normalizarCorreo } from './indiceCorreo';
export * from './tipos';
export { responderSeguimiento } from './seguimiento';
export { MODELO_TRANSCRIPCION, crearTranscripcionElevenLabs } from './transcripcion';

/** Límite por IP de la lectura pública, sobre el mismo Redis que los demás límites. */
export function crearLimiteLecturaReal(env: Env): (ip: string) => Promise<boolean> {
  return crearLimiteLectura(crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN }));
}

/** Servicios reales: Redis, Resend, pdf-lib, ElevenLabs y límites. */
export function crearServicios(env: Env): Servicios {
  const ahora = () => new Date();
  const almacen = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
  const indiceCorreo = crearRepositorioIndiceCorreo(almacen, { pepper: env.CORREO_PEPPER, ahora });
  return {
    indiceCorreo,
    casos: crearRepositorioRedis(almacen, { ahora, indiceCorreo }),
    transcripcion: crearTranscripcionElevenLabs({ apiKey: env.ELEVENLABS_API_KEY }),
    correo: crearCorreoResend({
      modo: env.EMAIL_MODE,
      remitente: env.EMAIL_FROM,
      buzonDemo: env.DEMO_INBOX,
      permitidos: env.ALLOWED_RECIPIENTS,
      cliente: crearClienteResend(env.RESEND_API_KEY),
    }),
    pdf: crearServicioPdf(),
    limites: crearLimitesRedis(almacen, { limiteDiario: env.DAILY_CASE_LIMIT, ahora }),
    ahora,
  };
}

/** Opciones del mensajero a partir del entorno. */
export function opcionesMensajero(env: Env): OpcionesMensajero {
  return {
    buzonDemo: env.DEMO_INBOX,
    permitidos: env.ALLOWED_RECIPIENTS,
    segundosSeguimiento: env.FOLLOWUP_SECONDS,
    urlBase: env.NEXT_PUBLIC_BASE_URL,
  };
}

// El contenedor importa esta función tal cual: toma su configuración del entorno en cada llamada.
// No recibe `validar` (los validadores de la carta son del paquete 1 y `services` no importa `orchestrator`):
// para activar la defensa final del 422, el contenedor debe usar `crearMensajero({ ...opcionesMensajero(env), validar })`.
export const aprobarYEnviar: AprobarYEnviar = (casoId, cartaVersion, deps) =>
  crearMensajero(opcionesMensajero(obtenerEnvReal())).aprobarYEnviar(casoId, cartaVersion, deps);
