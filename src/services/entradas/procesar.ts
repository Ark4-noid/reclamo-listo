import {
  mensajeError, type Contenedor, type IniciarEntradaRespuesta, type RastroRapido, type TipoDocumento,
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

/** Frase del tablero para el rastro del clasificador rápido. Se arma aquí, con datos estructurados: nada externo la escribe. */
export function textoRastroRapido(rastro: RastroRapido): string {
  return rastro.decision === 'usado' && rastro.tipo && rastro.tipo !== 'otro' && rastro.confianza !== undefined
    ? `Clasificador rápido: ${NOMBRE_RAPIDO[rastro.tipo]} · ${coma(rastro.confianza)} · ${coma(rastro.ms / 1000)} s`
    : 'Clasificador rápido dudó; revisa Claude';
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
    // Primer paso de la corrida: el rastro del clasificador rápido. Si no se puede escribir, el caso sigue igual.
    if (rapido) {
      await servicios.casos.agregarEvento(destino.id, corrida.runId, {
        tipo: 'agente.paso', agente: 'lector', texto: textoRastroRapido(rapido), herramienta: 'ver_imagen', enlace: null,
      }).catch(() => undefined);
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
