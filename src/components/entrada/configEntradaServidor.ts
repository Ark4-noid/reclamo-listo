import type { Pais } from '@/contracts';
import { cobrosActivos, obtenerEnv, plazosActivos, suscripcionesActivas, vuelosActivos } from '@/lib/env';
import type { ConfigEntrada } from './motorEntrada';

function paisesHabilitados(): Pais[] {
  try {
    return obtenerEnv().PAISES_HABILITADOS;
  } catch {
    return ['MX'];
  }
}

/** Las banderas de la entrada, leídas del entorno del servidor. La usan `/`, `/app` y `/guia`. */
export function configEntradaServidor(): ConfigEntrada {
  return {
    suscripciones: suscripcionesActivas(),
    plazos: plazosActivos(),
    vuelos: vuelosActivos(),
    cobros: cobrosActivos(),
    paisesHabilitados: paisesHabilitados(),
  };
}
