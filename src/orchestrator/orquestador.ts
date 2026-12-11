// R16: despacha por tipo; presupuesto, eventos y cierre atómico son comunes.
import type { Agentes } from '@/agents/tipos';
import { CorridaObsoleta, ErrorAgente, ErrorReclamo, mensajeError,
  type Caso, type CierreCorrida, type CodigoError, type Contexto, type ErrorCaso,
  type EventoNuevo, type Pais, type ProcesarCaso } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { exigirDatosCompletos, obtenerModuloTipo, type ResultadoTipo } from '@/services/tipos';
import { TOTAL_MS, conSenal, crearPresupuesto } from './presupuesto';
export { TIEMPOS } from './tiempos';

export type OpcionesOrquestador = {
  /** Tope duro de la corrida. Por defecto, 100 s. */
  totalMs?: number;
  /** Dónde se registra la duración de cada etapa. Por defecto, la consola. */
  registrar?: (linea: string) => void;
};

/** Parte del tope duro que se guarda para la escritura final: el trabajo se corta a los 98 s. */
export const RESERVA_CIERRE_MS = 2_000;
/** Lo más que se espera a cada escritura de cierre. */
export const TOPE_CIERRE_MS = 5_000;

class CierreSinRespuesta extends Error {
  constructor(ms: number) {
    super(`El cierre no respondió en ${ms} ms`);
    this.name = 'CierreSinRespuesta';
  }
}

/** Espera una promesa como mucho `ms`. Si no responde, rechaza; la promesa sigue por su cuenta. */
function conTope<T>(promesa: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const reloj = setTimeout(() => reject(new CierreSinRespuesta(ms)), ms);
    promesa.then(
      (valor) => { clearTimeout(reloj); resolve(valor); },
      (error) => { clearTimeout(reloj); reject(error); },
    );
  });
}

export function crearOrquestador(agentes: Agentes, opciones: OpcionesOrquestador = {}): ProcesarCaso {
  const totalMs = opciones.totalMs ?? TOTAL_MS;
  const reservaCierreMs = Math.min(RESERVA_CIERRE_MS, totalMs / 2);
  const registrar = opciones.registrar ?? ((linea: string) => console.info(linea));

  return async (casoId, runId, deps) => {
    const presupuesto = crearPresupuesto({ totalMs, reservaCierreMs });
    let terminada = false;
    /**
     * Corta el flujo si la corrida ya terminó o se agotó su tiempo. Se llama después de cada espera
     * de E/S y antes de invocar a un agente: un flujo vencido no lee, no llama y no escribe más.
     */
    const seguir = (): void => {
      if (terminada || presupuesto.signal.aborted) {
        throw presupuesto.signal.reason instanceof Error ? presupuesto.signal.reason : new Error('La corrida terminó');
      }
    };
    let pais: Pais = 'MX';
    // Lo que ya se sabe del caso. Si la corrida termina en error, se guarda lo que haya.
    const parcial: Partial<Caso> = {};

    const emitir = async (evento: EventoNuevo): Promise<void> => {
      if (terminada) return;
      try {
        await deps.casos.agregarEvento(casoId, runId, evento);
      } catch (e) {
        // No lanza: si la corrida es obsoleta, el evento se ignora.
        if (!(e instanceof CorridaObsoleta)) registrar(`[corrida ${runId}] evento ${evento.tipo} no guardado: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    async function flujo(): Promise<ResultadoTipo> {
      const caso = await deps.casos.leer(casoId);
      seguir();
      if (!caso || caso.runId !== runId || caso.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
      pais = caso.pais ?? caso.boleta?.paisDetectado ?? 'MX';
      const hoy = hoyEn(pais, deps.ahora());
      const modulo = obtenerModuloTipo(caso.tipo);
      exigirDatosCompletos(caso, modulo);
      await emitir({ tipo: 'caso.estado', estado: 'procesando' });
      /** Llama a un agente con su tope. Si la señal vence, sigue sin esperarlo y descarta sus eventos tardíos. */
      async function llamar<T>(etapa: string, tiempos: { tope: number; reserva: number }, f: (c: Contexto) => Promise<T>): Promise<T> {
        seguir();
        const signal = presupuesto.paraAgente(tiempos.tope, tiempos.reserva);
        // Sin tiempo para este agente: no se le invoca.
        if (signal.aborted) throw signal.reason;
        const contexto: Contexto = {
          deps, hoy, signal,
          emitir: async (e) => { if (!signal.aborted) await emitir(e); },
        };
        const desde = presupuesto.transcurrido();
        let fin = 'ok';
        try {
          return await conSenal(Promise.resolve().then(() => f(contexto)), signal);
        } catch (e) {
          fin = signal.aborted ? 'tope agotado' : `falló: ${e instanceof Error ? e.message : String(e)}`;
          throw e;
        } finally {
          registrar(`[corrida ${runId}] ${etapa.padEnd(12)} ${String(presupuesto.transcurrido() - desde).padStart(6)} ms  ${fin}`);
        }
      }

      const resultado = await modulo.procesar(caso, {
        deps, hoy, signal: presupuesto.signal, emitir, agentes, modulo, seguir, llamar,
        restante: presupuesto.restante,
        guardarParcial(cambios) {
          seguir();
          Object.assign(parcial, cambios);
          if (cambios.pais) pais = cambios.pais;
        },
      });
      seguir();
      if (resultado.estado === 'listo_para_aprobar') {
        const problemas = modulo.validarCarta({ ...caso, ...resultado.cambios }, hoy);
        if (problemas.length) throw new ErrorAgente('CARTA_NO_VALIDA', { seRecupera: false, agente: 'revisor' });
      }
      return resultado;
    }

    function aErrorCaso(e: unknown): ErrorCaso {
      const codigo: CodigoError = e instanceof ErrorAgente || e instanceof ErrorReclamo ? e.codigo : 'ERROR_INTERNO';
      return { codigo, mensaje: mensajeError(codigo, pais), agente: e instanceof ErrorAgente ? e.agente : null };
    }

    const corriendo = flujo();
    corriendo.catch(() => {}); // si gana el reloj, el flujo sigue vivo y su rechazo no debe quedar sin manejar

    let cierre: CierreCorrida;
    let obsoleta = false;
    try {
      cierre = await Promise.race([corriendo, presupuesto.agotado]);
    } catch (e) {
      obsoleta = e instanceof CorridaObsoleta;
      if (!obsoleta && !(e instanceof ErrorAgente)) registrar(`[corrida ${runId}] error: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
      cierre = { estado: 'error', error: aErrorCaso(e), cambios: { ...parcial } };
    }
    // Desde aquí la corrida no emite nada más: un agente que termine tarde no puede cambiar nada,
    // y el flujo, si sigue vivo, se corta en su próxima comprobación.
    terminada = true;
    presupuesto.cerrar();
    if (obsoleta) return;

    // El cierre es la única escritura que queda. Su espera está acotada por `TOPE_CIERRE_MS` y por lo
    // que reste del tope duro: una escritura lenta o colgada no puede retener la función más allá de él.
    const cerrar = async (c: CierreCorrida): Promise<'cerrada' | 'obsoleta'> => {
      const espera = Math.min(TOPE_CIERRE_MS, presupuesto.restante());
      if (espera <= 0) throw new CierreSinRespuesta(0);
      const escritura = deps.casos.cerrarCorrida(casoId, runId, c);
      escritura.catch(() => {}); // si vence la espera, su resultado tardío no queda sin manejar
      try {
        await conTope(escritura, espera);
        return 'cerrada';
      } catch (e) {
        if (e instanceof CorridaObsoleta) return 'obsoleta';
        throw e;
      }
    };
    const describir = (c: CierreCorrida) => (c.estado === 'error' ? c.error.codigo : c.estado);
    let final: string = describir(cierre);
    try {
      if (await cerrar(cierre) === 'obsoleta') final = 'corrida obsoleta';
    } catch (e) {
      registrar(`[corrida ${runId}] no se pudo cerrar en ${cierre.estado}: ${e instanceof Error ? e.message : String(e)}`);
      if (e instanceof CierreSinRespuesta) {
        // La escritura sigue en curso y puede llegar a completarse: no se intenta otra encima.
        final = `sin cerrar (${describir(cierre)})`;
      } else {
        // El resultado no cumplió los invariantes del caso: se cierra en error, sin datos parciales.
        const codigo: CodigoError = cierre.estado === 'error' ? cierre.error.codigo : 'ERROR_INTERNO';
        try {
          final = await cerrar({ estado: 'error', error: { codigo, mensaje: mensajeError(codigo, pais), agente: null } }) === 'obsoleta' ? 'corrida obsoleta' : codigo;
        } catch (e2) {
          registrar(`[corrida ${runId}] no se pudo cerrar en error: ${e2 instanceof Error ? e2.message : String(e2)}`);
          final = `sin cerrar (${codigo})`;
        }
      }
    }
    // El total incluye la escritura terminal: es lo que tardó la corrida de verdad.
    registrar(`[corrida ${runId}] total        ${String(presupuesto.transcurrido()).padStart(6)} ms  ${final}`);
  };
}
