import type { Contenedor, Suscripcion } from '@/contracts';
import { modelosDeEntorno } from '@/agents';
import { obtenerContenedor } from '@/lib/container';
import { obtenerEnv, usaFalsos } from '@/lib/env';
import { crearLimitesRedis } from '@/services/limites';
import { crearAlmacenUpstash, type AlmacenRedis } from '@/services/redis/almacen';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearClasificadorReal } from './clasificador';
import { crearContactoSuscripcion } from './contacto';
import { opcionesJevDeEntorno } from './jev';
import { crearCompletarDatos } from './datos';
import { crearRepositorioEntradas } from './persistencia';
import { crearServicioEntradas } from './servicio';

function crear(contenedor: Contenedor, almacen: AlmacenRedis) {
  const env = obtenerEnv();
  const repo = crearRepositorioEntradas(almacen, contenedor.servicios.ahora);
  const clasificar = contenedor.clasificarDocumento
    ? contenedor.clasificarDocumento : crearClasificadorReal(modelosDeEntorno().fast);
  const entradas = crearServicioEntradas({ repo, clasificar, banderas: env, contenedor, jev: opcionesJevDeEntorno() });
  const limites = crearLimitesRedis(almacen, { limiteDiario: env.DAILY_CASE_LIMIT, ahora: contenedor.servicios.ahora });
  const completarDatos = crearCompletarDatos((id, respuestas, versionEsperada) =>
    contenedor.servicios.casos.guardarDatos(id, { respuestas, versionEsperada }));
  const contacto = contenedor.suscripciones ? crearContactoSuscripcion({
    modulo: contenedor.suscripciones, buzonDemo: env.DEMO_INBOX, segundosAviso: env.FOLLOWUP_SECONDS,
    registrar: async (s: Suscripcion) => {
      const indice = contenedor.suscripciones!.servicios.indiceCorreo ?? contenedor.servicios.indiceCorreo;
      if (!s.persona) return;
      await indice?.registrar({ tipo: 'suscripcion', id: s.id, correo: s.persona.correo, venceEn: s.venceEn });
    },
  }) : null;
  return { contenedor, almacen, repo, entradas, limites, contacto, completarDatos };
}

export type RuntimeEntradas = ReturnType<typeof crear>;
const global = globalThis as typeof globalThis & { __entradaUnica?: RuntimeEntradas };

/** Separate composition root: no changes to the integrator-owned container. */
export function obtenerEntradas(): RuntimeEntradas {
  const contenedor = obtenerContenedor();
  if (global.__entradaUnica?.contenedor === contenedor) return global.__entradaUnica;
  const env = obtenerEnv();
  const almacen = usaFalsos() ? crearAlmacenMemoria(contenedor.servicios.ahora)
    : crearAlmacenUpstash({ url: env.KV_REST_API_URL!, token: env.KV_REST_API_TOKEN! });
  global.__entradaUnica = crear(contenedor, almacen);
  return global.__entradaUnica;
}

export function reiniciarEntradas(): void { delete global.__entradaUnica; }
