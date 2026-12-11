import {
  mensajeError, type Contenedor, type IniciarEntradaRespuesta, type Pais, type RastroRapido, type TipoDocumento,
} from '@/contracts';
import { obtenerEnv } from '@/lib/env';
import { datosFaltantes, exigirModuloDisponible } from '@/services/tipos';

const NOMBRE_RAPIDO: Readonly<Record<Exclude<TipoDocumento, 'otro'>, string>> = {
  boleta: 'boleta o ticket',
  pase_abordar: 'pase de abordar',
  estado_cuenta: 'estado de cuenta',
  suscripcion: 'suscripción',
};

const coma = (n: number) => n.toFixed(2).replace('.', ',');

/** Espera máxima por la escritura del rastro: el caso nunca queda detenido por el tablero. */
export const TOPE_RASTRO_MS = 500;

/** Espera a `trabajo` como mucho `topeMs`; un rechazo o una escritura que no termina se ignoran. */
async function esperarConTope(trabajo: Promise<unknown>, topeMs: number): Promise<void> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([trabajo.catch(() => undefined), new Promise<void>(listo => { reloj = setTimeout(listo, topeMs); })]);
  } finally {
    clearTimeout(reloj);
  }
}

/** Frase del tablero para el rastro del clasificador rápido. Se arma aquí, con datos estructurados: nada externo la escribe. */
const NOMBRE_PAIS_RAPIDO: Readonly<Record<Pais, string>> = { MX: 'México', CL: 'Chile' };

/**
 * Con Jev usado, la confianza que se muestra es la menor de las dos respuestas (tipo y país): la del conjunto.
 * Un rastro de antes de la pregunta de país (sin `pais`) muestra solo el tipo.
 */
export function textoRastroRapido(rastro: RastroRapido): string {
  if (rastro.decision === 'duda_pais') return 'Clasificador rápido dudó del país; revisa Claude';
  if (rastro.decision !== 'usado' || !rastro.tipo || rastro.tipo === 'otro' || rastro.confianza === undefined) {
    return 'Clasificador rápido dudó; revisa Claude';
  }
  const confianza = Math.min(rastro.confianza, rastro.confianzaPais ?? rastro.confianza);
  const pais = rastro.pais ? ` · ${NOMBRE_PAIS_RAPIDO[rastro.pais]}` : '';
  return `Clasificador rápido: ${NOMBRE_RAPIDO[rastro.tipo]}${pais} · ${coma(confianza)} · ${coma(rastro.ms / 1000)} s`;
}

/** Claim synchronously; the route schedules only the holder of a newly acquired run. */
export async function prepararProcesamiento(contenedor: Contenedor, destino: IniciarEntradaRespuesta): Promise<(() => Promise<void>) | null> {
  if (destino.tipo === 'suscripcion') {
    const modulo = contenedor.suscripciones;
    if (!modulo) return null;
    const repo = modulo.servicios.suscripciones;
    const s = await repo.leer(destino.id);
    if (s?.estado !== 'recibido' && s?.estado !== 'procesando') return null;
    const corrida = await repo.iniciarCorrida(destino.id);
    if (corrida.resultado !== 'iniciada') return null;
    return async () => {
      try {
        await modulo.procesar(destino.id, corrida.runId, modulo.servicios, {});
      } catch {
        await repo.cerrarCorrida(destino.id, corrida.runId, {
          estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: mensajeError('ERROR_INTERNO'), agente: null },
        }).catch(() => undefined);
      }
    };
  }
  const { servicios, procesarCaso } = contenedor;
  const caso = await servicios.casos.leer(destino.id);
  if (caso?.estado !== 'recibido' && caso?.estado !== 'procesando') return null;
  const env = obtenerEnv();
  if (!caso.pais || !env.PAISES_HABILITADOS.includes(caso.pais)) return null;
  if ((caso.tipo === 'vuelo' && (!env.VUELOS || caso.pais !== 'MX'))
    || (caso.tipo === 'cobro' && (!env.COBROS || !env.COBROS_PAISES.includes(caso.pais)))
    || ((caso.tipo === 'plazos' || caso.tipo === 'retracto') && (!env.PLAZOS || !env.PLAZOS_PAISES.includes(caso.pais)))) return null;
  if (datosFaltantes(caso, exigirModuloDisponible(caso.tipo)).length > 0) return null;
  const corrida = await servicios.casos.iniciarCorrida(destino.id);
  if (corrida.resultado !== 'iniciada') return null;
  const rapido = caso.clasificacion?.rapido;
  return async () => {
    // Primer paso de la corrida: el rastro del clasificador rápido. Se espera como mucho TOPE_RASTRO_MS para que
    // quede antes que los pasos del equipo; si falla o no termina, el caso sigue igual.
    if (rapido) {
      await esperarConTope(Promise.resolve().then(() => servicios.casos.agregarEvento(destino.id, corrida.runId, {
        tipo: 'agente.paso', agente: 'lector', texto: textoRastroRapido(rapido), herramienta: 'ver_imagen', enlace: null,
      })), TOPE_RASTRO_MS);
    }
    try {
      await procesarCaso(destino.id, corrida.runId, servicios);
    } catch {
      await servicios.casos.cerrarCorrida(destino.id, corrida.runId, {
        estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: mensajeError('ERROR_INTERNO', caso.pais), agente: null },
      }).catch(() => undefined);
    }
  };
}
