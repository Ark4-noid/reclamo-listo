// R16: despacha por tipo; presupuesto, eventos y cierre atómico son comunes.
import type { Agentes } from '@/agents/tipos';
import { filtrarLecturaMovimientos } from '@/agents/lectorMovimientos';
import { AgregadoPlazos, CodigoError, conPlazoRespuesta, CorridaObsoleta, ErrorAgente, ErrorReclamo, mensajeError,
  type CierreCorrida, type Contexto, type ErrorCaso,
  type EventoNuevo, type Pais, type ProcesarCaso } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { exigirDatosCompletos, exigirModuloDisponible, type AgentesModulo, type CambiosCorrida, type ResultadoTipo } from '@/services/tipos';
import { cambiosDeModulo, eventoDeModulo } from '@/services/tipos/limites';
import { sanearTextoConModulo } from '@/services/tipos/textoPersona';
import { venceAgregadoPlazos } from '@/services/plazos/repositorio';
import { TOTAL_MS, conSenal, crearPresupuesto } from './presupuesto';
import { diagnosticoError } from './diagnosticoError';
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

/** Provider messages, stacks and causes can repeat personal content. Log only known codes. */
function codigoSeguro(error: unknown): CodigoError {
  if (error instanceof CierreSinRespuesta) return 'TIEMPO_AGOTADO';
  if (error instanceof ErrorAgente || error instanceof ErrorReclamo) {
    const codigo = CodigoError.safeParse(error.codigo);
    if (codigo.success) return codigo.data;
  }
  return 'ERROR_INTERNO';
}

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
    const parcial: CambiosCorrida = {};
    let plazosPendientes: ResultadoTipo['plazos'];

    const emitir = async (evento: EventoNuevo): Promise<void> => {
      if (terminada) return;
      try {
        await deps.casos.agregarEvento(casoId, runId, evento);
      } catch (e) {
        // No lanza: si la corrida es obsoleta, el evento se ignora.
        if (!(e instanceof CorridaObsoleta)) registrar(`[corrida ${runId}] evento ${evento.tipo} no guardado: ${codigoSeguro(e)} ${diagnosticoError(e)}`);
      }
    };
    async function flujo(): Promise<ResultadoTipo> {
      const caso = await deps.casos.leer(casoId);
      seguir();
      if (!caso || caso.runId !== runId || caso.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
      pais = caso.pais ?? caso.boleta?.paisDetectado ?? 'MX';
      const hoy = hoyEn(pais, deps.ahora());
      const modulo = exigirModuloDisponible(caso.tipo);
      exigirDatosCompletos(caso, modulo);
      await emitir({ tipo: 'caso.estado', estado: 'procesando' });
      const imagen = await deps.casos.leerBoleta(casoId); seguir();
      const audio = imagen && caso.tieneAudio ? await deps.casos.leerAudio(casoId) : null; seguir();
      const plazosGuardados = (caso.tipo === 'plazos' || caso.tipo === 'retracto') && /^[A-Za-z0-9_-]{21,128}$/.test(caso.id)
        ? await deps.casos.leerPlazos(caso.id) : null; seguir();
      let transcrito: string | null = null;
      const emitirProgreso = async (e: Parameters<typeof eventoDeModulo>[0]) => { seguir(); await emitir(eventoDeModulo(e)); };
      function contextoAgente(signal: AbortSignal): Contexto {
        return { hoy, signal, ...(modulo.plazoRespuesta ? { plazoRespuesta: structuredClone(modulo.plazoRespuesta) } : {}), emitir: async e => {
          try { if (!signal.aborted) await emitirProgreso(eventoDeModulo(e as Parameters<typeof eventoDeModulo>[0])); }
          catch { registrar(`[corrida ${runId}] evento de agente descartado`); }
        },
          deps: { ...deps, transcripcion: { transcribir: async (archivo, senal) => {
            const texto = sanearTextoConModulo(modulo, await deps.transcripcion.transcribir(archivo, senal));
            if (!signal.aborted) transcrito = texto;
            return texto;
          } } },
        };
      }
      function ligar(c: Contexto): AgentesModulo {
        const comprobar = () => { seguir(); if (c.signal.aborted) throw c.signal.reason; };
        return Object.freeze({
          lector: e => { comprobar(); return agentes.lector(e, c); }, escucha: e => { comprobar(); return agentes.escucha(e, c); },
          derechos: e => { comprobar(); return agentes.derechos(e, c); }, detective: e => { comprobar(); return agentes.detective(e, c); },
          redactor: e => { comprobar(); return agentes.redactor(e, c); }, revisor: e => { comprobar(); return agentes.revisor(e, c); },
          ...(agentes.cruce ? { cruce: (e: Parameters<NonNullable<Agentes['cruce']>>[0]) => { comprobar(); return agentes.cruce!(e, c); } } : {}),
          ...(agentes.lectorMovimientos ? { lectorMovimientos: async (e: Parameters<NonNullable<Agentes['lectorMovimientos']>>[0]) => {
            comprobar(); const lectura = await agentes.lectorMovimientos!(e, c); comprobar();
            return filtrarLecturaMovimientos(lectura);
          } } : {}),
          // C8: lectura propia del pase de abordar (mismo patrón aditivo que lectorMovimientos).
          ...(agentes.lectorPase ? { lectorPase: (e: Parameters<NonNullable<Agentes['lectorPase']>>[0]) => { comprobar(); return agentes.lectorPase!(e, c); } } : {}),
        });
      }

      /** Llama a un agente con su tope. Si la señal vence, sigue sin esperarlo y descarta sus eventos tardíos. */
      async function llamar<T>(etapa: string, tiempos: { tope: number; reserva: number }, f: (equipo: AgentesModulo) => Promise<T>): Promise<T> {
        seguir();
        const signal = presupuesto.paraAgente(tiempos.tope, tiempos.reserva);
        // Sin tiempo para este agente: no se le invoca.
        if (signal.aborted) throw signal.reason;
        const equipo = ligar(contextoAgente(signal));
        const desde = presupuesto.transcurrido();
        let fin = 'ok';
        try {
          return await conSenal(Promise.resolve().then(() => f(equipo)), signal);
        } catch (e) {
          fin = signal.aborted ? 'tope agotado' : `falló: ${codigoSeguro(e)} ${diagnosticoError(e)}`;
          throw e;
        } finally {
          registrar(`[corrida ${runId}] ${etapa.padEnd(12)} ${String(presupuesto.transcurrido() - desde).padStart(6)} ms  ${fin}`);
        }
      }

      const recibido = await modulo.procesar(structuredClone(caso), {
        hoy, signal: presupuesto.signal, emitir: emitirProgreso, agentes: ligar(contextoAgente(presupuesto.signal)), modulo, seguir, llamar,
        insumos: Object.freeze({ imagen, audio, plazosGuardados: structuredClone(plazosGuardados), transcripcionRecuperada: () => transcrito }),
        async descartarAudio() {
          seguir();
          const actual = await deps.casos.leer(casoId); seguir();
          if (!actual || actual.runId !== runId || actual.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
          await deps.casos.borrarAudio(casoId).catch(() => {}); seguir();
        },
        restante: presupuesto.restante,
        guardarParcial(cambios) {
          seguir();
          const copia = cambiosDeModulo(cambios, caso.tipo);
          if (copia.carta) copia.carta = conPlazoRespuesta(copia.carta, modulo.plazoRespuesta);
          Object.assign(parcial, copia);
          if (copia.pais) pais = copia.pais;
        },
      });
      seguir();
      // Leer cada propiedad una sola vez. Ningún objeto del módulo participa en el cierre.
      const resultado = structuredClone({ estado: recibido.estado, cambios: recibido.cambios, plazos: recibido.plazos });
      if (resultado.estado !== 'listo_para_aprobar' && resultado.estado !== 'plazos_guardados') throw new ErrorReclamo('DATOS_INVALIDOS');
      resultado.cambios = cambiosDeModulo(resultado.cambios, caso.tipo);
      if (resultado.cambios.carta) resultado.cambios.carta = conPlazoRespuesta(resultado.cambios.carta, modulo.plazoRespuesta);
      if (resultado.plazos) {
        const agregado = AgregadoPlazos.parse(resultado.plazos.agregado);
        const aviso = resultado.plazos.proximoAviso;
        const vence = Date.parse(venceAgregadoPlazos(agregado.plazos));
        // Identidad, cuota y efectos del agregado pertenecen a contacto/cron, no al cálculo.
        if (agregado.id !== caso.id || agregado.correo !== (plazosGuardados?.correo ?? null)
          || agregado.cambiosCorreo !== (plazosGuardados?.cambiosCorreo ?? 0)
          || JSON.stringify(agregado.avisos) !== JSON.stringify(plazosGuardados?.avisos ?? {})
          || vence <= deps.ahora().getTime()
          || !(aviso === null || (aviso instanceof Date && Number.isFinite(aviso.getTime()) && aviso.getTime() < vence))) throw new ErrorReclamo('DATOS_INVALIDOS');
        plazosPendientes = { agregado, proximoAviso: aviso ? new Date(aviso.getTime()) : null };
      }
      if (resultado.estado === 'listo_para_aprobar') {
        const problemas = modulo.validarCarta(structuredClone({ ...caso, ...resultado.cambios }), hoy);
        if (problemas.length) throw new ErrorAgente('CARTA_NO_VALIDA', { seRecupera: false, agente: 'revisor' });
      }
      return { estado: resultado.estado, cambios: resultado.cambios };
    }

    function aErrorCaso(e: unknown): ErrorCaso {
      const codigo = codigoSeguro(e);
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
      if (!obsoleta && !(e instanceof ErrorAgente) && !(e instanceof ErrorReclamo)) registrar(`[corrida ${runId}] error: ${codigoSeguro(e)} ${diagnosticoError(e)}`);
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
    let confirmada = false;
    try {
      if (await cerrar(cierre) === 'obsoleta') final = 'corrida obsoleta';
      else confirmada = true;
    } catch (e) {
      registrar(`[corrida ${runId}] no se pudo cerrar en ${cierre.estado}: ${codigoSeguro(e)} ${diagnosticoError(e)}`);
      if (e instanceof CierreSinRespuesta) {
        // La escritura sigue en curso y puede llegar a completarse: no se intenta otra encima.
        final = `sin cerrar (${describir(cierre)})`;
      } else {
        // El resultado no cumplió los invariantes del caso: se cierra en error, sin datos parciales.
        const codigo: CodigoError = cierre.estado === 'error' ? cierre.error.codigo : 'ERROR_INTERNO';
        try {
          final = await cerrar({ estado: 'error', error: { codigo, mensaje: mensajeError(codigo, pais), agente: null } }) === 'obsoleta' ? 'corrida obsoleta' : codigo;
        } catch (e2) {
          registrar(`[corrida ${runId}] no se pudo cerrar en error: ${codigoSeguro(e2)} ${diagnosticoError(e2)}`);
          final = `sin cerrar (${codigo})`;
        }
      }
    }
    if (confirmada && cierre.estado !== 'error' && plazosPendientes) {
      // El cierre ya es durable: un fallo auxiliar no puede convertirlo en una corrida fallida.
      for (let intento = 0; intento < 2; intento++) {
        try {
          const espera = Math.min(TOPE_CIERRE_MS, presupuesto.restante());
          if (espera <= 0) throw new CierreSinRespuesta(0);
          await conTope(deps.casos.guardarPlazos(plazosPendientes.agregado, plazosPendientes.proximoAviso), espera);
          break;
        } catch (e) {
          if (intento === 1 || e instanceof CierreSinRespuesta) {
            registrar(`[corrida ${runId}] agregado de plazos pendiente de persistir`);
            break;
          }
          registrar(`[corrida ${runId}] reintentando guardado del agregado de plazos`);
        }
      }
    }
    // El total incluye la escritura terminal: es lo que tardó la corrida de verdad.
    registrar(`[corrida ${runId}] total        ${String(presupuesto.transcurrido()).padStart(6)} ms  ${final}`);
  };
}
