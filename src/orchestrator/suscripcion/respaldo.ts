// Respaldo del Detective de «Cancela a tiempo» y comprobación de lo que devuelve.
// Código puro. Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 2 y 4.
import { CanalCancelacion } from '@/contracts';
import { PASOS_GENERALES, buscarServicio, type ServicioConocido } from '@/legal/servicios';

/** Canal cuando el Detective falla o no confirma: la entrada del directorio; si no hay, `no_encontrado`. */
export function canalDeRespaldo(servicio: string, descartados: CanalCancelacion['descartados'] = []): CanalCancelacion {
  const conocido = buscarServicio(servicio);
  const comun = { pasos: [...PASOS_GENERALES], pasosVerificados: false, verificado: false, demostracion: conocido?.demostracion ?? false, descartados: descartados.slice(0, 3) };
  if (conocido?.respaldo) {
    return {
      ...comun, tipo: 'pagina', origen: 'directorio',
      urlCancelacion: conocido.respaldo.urlCancelacion, fuenteUrl: conocido.respaldo.fuenteUrl, fuenteTitulo: null,
    };
  }
  return { ...comun, tipo: 'no_encontrado', origen: 'ninguno', urlCancelacion: null, fuenteUrl: null, fuenteTitulo: null };
}

/** true si la dirección es https y su dominio es uno de los del servicio (o un subdominio). */
export function urlDelServicio(url: string | null, servicio: ServicioConocido): boolean {
  if (url === null) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username !== '' || u.password !== '') return false;
    const host = u.hostname.toLowerCase();
    return servicio.dominios.some(d => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/**
 * Lo que el orquestador exige del canal antes de guardarlo, venga de donde venga. No repite la
 * comprobación literal contra la página (esa es del Detective, que tiene el texto): comprueba lo que
 * se puede comprobar sin ella. Si algo no cuadra, devuelve el respaldo.
 */
export function comprobarCanal(propuesto: unknown, servicio: string): CanalCancelacion {
  const leido = CanalCancelacion.safeParse(propuesto);
  if (!leido.success) return canalDeRespaldo(servicio);
  const canal = leido.data;
  const conocido = buscarServicio(servicio);
  const respaldo = () => canalDeRespaldo(servicio, canal.descartados);

  // Un servicio fuera del directorio nunca lleva página.
  if (conocido === null) return respaldo();
  if (canal.tipo === 'no_encontrado' || canal.origen === 'ninguno') return respaldo();
  if (!urlDelServicio(canal.urlCancelacion, conocido) || !urlDelServicio(canal.fuenteUrl, conocido)) return respaldo();
  if (canal.origen === 'directorio') {
    // Del directorio solo sale la dirección del directorio, sin verificar.
    if (canal.urlCancelacion !== conocido.respaldo?.urlCancelacion) return respaldo();
    return { ...canal, verificado: false, pasosVerificados: false, pasos: [...PASOS_GENERALES], demostracion: conocido.demostracion };
  }
  if (!canal.verificado) return respaldo();
  return {
    ...canal,
    demostracion: conocido.demostracion,
    pasos: canal.pasosVerificados ? canal.pasos : [...PASOS_GENERALES],
  };
}
