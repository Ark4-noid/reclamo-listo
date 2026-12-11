// Motor de lecturas del registro (docs/spec/suscripciones/01-flujo-y-pantallas.md, sección 4.0).
// Propio de este trámite: no generaliza el motor de reclamos. Sin React ni DOM.
// - `recibido`: llama una vez a `procesar` y sondea.
// - `recibido` y `procesando`: lee cada 1 s con `desde=<último seq>`.
// - `vigilando`: siempre hay un despertar armado (despertarAviso.ts) y además lee al recuperar el foco.
// - `preparada` (R7): sin aviso ni sondeo; lee al recuperar el foco, por si se dio el contacto en otra pestaña.
// - Otros estados: sin sondeo.
import { mensajeError, type CodigoError, type EventoCaso, type SuscripcionConEventos, type Suscripcion } from '@/contracts';
import { ErrorApi, ErrorRed } from '../clienteApi';
import { ENTRE_EVENTOS_MS, esperaTras, instanteBase, type EventoEnCola } from '../ritmoEventos';
import { crearDespertarAviso } from './despertarAviso';

export type ConexionSuscripcion = 'cargando' | 'conectado' | 'reconectando' | 'no_existe';
export type ErrorVisibleSuscripcion = { codigo: CodigoError; mensaje: string };

export type EstadoMotorSuscripcion = {
  suscripcion: Suscripcion | null;
  /** Eventos de la corrida vigente ya mostrados, en orden. */
  eventos: EventoCaso[];
  conexion: ConexionSuscripcion;
  /** Hora del servidor de la última lectura: las pantallas calculan «hoy en México» con ella. */
  ahora: string | null;
  /** Error ocurrido en esta página (no el que trae el registro). */
  error: ErrorVisibleSuscripcion | null;
};

export type ApiSuscripcion = {
  leer: (id: string, desde: number, signal?: AbortSignal) => Promise<SuscripcionConEventos>;
  procesar: (id: string) => Promise<unknown>;
};

export type MotorSuscripcion = {
  iniciar: () => void;
  detener: () => void;
  estado: () => EstadoMotorSuscripcion;
  leer: () => Promise<void>;
  /** Muestra un registro que llegó por otra ruta (decidir). */
  aplicar: (suscripcion: Suscripcion) => void;
  /** Vuelve a sondear tras un `procesar` aceptado (reintento o fecha escrita). */
  reanudar: () => void;
  ponerError: (error: ErrorVisibleSuscripcion | null) => void;
  marcarNoExiste: () => void;
  /** La página recuperó el foco o la visibilidad. */
  alVolver: () => void;
};

export const SONDEO_SUSCRIPCION_MS = 1_000;
export const REINTENTO_RED_SUSCRIPCION_MS = 2_000;
export const PAUSA_FINAL_SUSCRIPCION_MS = 1_000;
export const LIMITE_CORRIDA_SUSCRIPCION_MS = 110_000;
export const TIEMPO_PETICION_SUSCRIPCION_MS = 8_000;

export const ESTADO_INICIAL_SUSCRIPCION: EstadoMotorSuscripcion = { suscripcion: null, eventos: [], conexion: 'cargando', ahora: null, error: null };

const enCorrida = (s: Suscripcion | null) => s !== null && (s.estado === 'recibido' || s.estado === 'procesando');

type Temporizador = ReturnType<typeof setTimeout>;

export function crearMotorSuscripcion(id: string, api: ApiSuscripcion, alCambiar: (estado: EstadoMotorSuscripcion) => void): MotorSuscripcion {
  let vivo = false;
  let estado = ESTADO_INICIAL_SUSCRIPCION;
  const temporizadores = new Set<Temporizador>();

  let pendiente: Suscripcion | null = null; // registro final, a la espera de que se muestren sus eventos
  let runId: string | null | undefined;
  let ultimoSeq = 0;
  let cola: EventoEnCola[] = [];
  let baseAnterior: number | null = null;
  let drenando = false;
  let leyendo = false;
  let peticion: AbortController | null = null;
  let procesarPedido = false;
  let agotado = false;
  // Sube cada vez que el registro llega por otra ruta (decidir): una lectura pedida antes ya no vale.
  let generacion = 0;
  let enVuelo: Promise<void> | null = null;
  let generacionEnVuelo = 0;
  let tSondeo: Temporizador | undefined;
  let tVence: Temporizador | undefined;

  const publicar = (cambios: Partial<EstadoMotorSuscripcion>) => {
    estado = { ...estado, ...cambios };
    if (vivo) alCambiar(estado);
  };
  const despues = (fn: () => void, ms: number): Temporizador => {
    const t = setTimeout(() => {
      temporizadores.delete(t);
      if (vivo) fn();
    }, ms);
    temporizadores.add(t);
    return t;
  };
  const cancelar = (t: Temporizador | undefined) => {
    if (t === undefined) return;
    clearTimeout(t);
    temporizadores.delete(t);
  };
  const programarSondeo = (ms: number) => {
    cancelar(tSondeo);
    tSondeo = despues(() => void leer(), ms);
  };

  const despertar = crearDespertarAviso(() => {
    if (vivo) void leer();
  });

  /** Dice al despertar en qué quedó el registro. `ahora` es la hora del servidor de esa misma lectura. */
  function vigilar(s: Suscripcion, ahora: string | null) {
    if (s.estado === 'vigilando' && s.aviso && ahora) despertar.ver({ vigilando: true, instante: s.aviso.instante, ahora });
    else despertar.ver({ vigilando: false });
  }

  function vencer() {
    tVence = undefined;
    if (!enCorrida(estado.suscripcion) || pendiente !== null || agotado) return;
    agotado = true;
    cancelar(tSondeo);
    peticion?.abort();
    publicar({ error: { codigo: 'TIEMPO_AGOTADO', mensaje: mensajeError('TIEMPO_AGOTADO') } });
  }
  function cancelarVencimiento() {
    cancelar(tVence);
    tVence = undefined;
  }
  function armarVencimiento(transcurridoMs: number) {
    cancelarVencimiento();
    tVence = despues(vencer, Math.max(LIMITE_CORRIDA_SUSCRIPCION_MS - transcurridoMs, 0));
  }

  function pedirProcesar() {
    if (procesarPedido) return;
    procesarPedido = true;
    api.procesar(id).then(
      () => { if (vivo) programarSondeo(0); },
      (e: unknown) => {
        if (!vivo) return;
        if (!(e instanceof ErrorApi)) {
          procesarPedido = false; // sin conexión: la próxima lectura lo intenta otra vez
          return;
        }
        if (e.codigo !== 'SUSCRIPCION_NO_EXISTE') publicar({ error: { codigo: e.codigo, mensaje: e.message } });
      },
    );
  }

  /**
   * Publica el registro. El despertar se arma solo con `ahora`, la hora del servidor de una lectura
   * recién llegada: sin ella (fin de la animación, registro que vino de `decidir`) no se rearma,
   * porque la espera se calcularía con una hora vieja y el aviso se leería tarde.
   */
  function mostrar(s: Suscripcion, ahora: string | null) {
    publicar(ahora ? { suscripcion: s, ahora } : { suscripcion: s });
    if (s.estado === 'recibido') pedirProcesar();
    if (enCorrida(s)) {
      if (!agotado) programarSondeo(SONDEO_SUSCRIPCION_MS);
    } else {
      cancelar(tSondeo);
      cancelarVencimiento();
    }
    if (ahora) vigilar(s, ahora);
    else if (s.estado !== 'vigilando') despertar.ver({ vigilando: false });
  }

  function drenar() {
    if (drenando) return;
    drenando = true;
    const paso = () => {
      const actual = cola.shift();
      if (actual) {
        publicar({ eventos: [...estado.eventos, actual.evento] });
        despues(paso, esperaTras(actual, Date.now(), cola));
        return;
      }
      drenando = false;
      if (!pendiente) return;
      // Un segundo con todo en verde antes de la confirmación.
      const final = pendiente;
      despues(() => {
        if (pendiente !== final) return;
        pendiente = null;
        mostrar(final, null);
      }, final.estado === 'vigilando' || final.estado === 'preparada' ? PAUSA_FINAL_SUSCRIPCION_MS : ENTRE_EVENTOS_MS);
    };
    paso();
  }

  function recibir(respuesta: SuscripcionConEventos, desdePedido: number) {
    const s = respuesta.suscripcion;

    // Corrida nueva (reintento o fecha escrita): los eventos anteriores ya no valen.
    if (runId !== undefined && s.runId !== runId) {
      runId = s.runId;
      ultimoSeq = 0;
      cola = [];
      pendiente = null;
      cancelarVencimiento();
      publicar({ eventos: [] });
      if (desdePedido > 0) {
        programarSondeo(0); // se pidió desde un seq de la corrida vieja: se lee completa
        return;
      }
    }
    const primera = runId === undefined || estado.suscripcion === null;
    runId = s.runId;

    const nuevos = respuesta.eventos
      .filter(e => e.runId === s.runId && e.seq > ultimoSeq)
      .sort((a, b) => a.seq - b.seq);
    const ultimo = nuevos.at(-1);
    if (ultimo) ultimoSeq = ultimo.seq;

    // 110 s sin terminar: TIEMPO_AGOTADO. Se cuenta con horas del servidor (inicio de la corrida y `ahora`).
    if (!enCorrida(s)) {
      cancelarVencimiento();
    } else if (tVence === undefined && !agotado) {
      const primero = respuesta.eventos.find(e => e.runId === s.runId && e.seq === 1);
      const transcurrido = primero ? Date.parse(respuesta.ahora) - Date.parse(primero.ts) : 0;
      armarVencimiento(Number.isFinite(transcurrido) ? Math.max(transcurrido, 0) : 0);
    }

    // Primera lectura, o una pantalla que no es la del equipo: sin animación.
    if (primera || !enCorrida(estado.suscripcion)) {
      if (nuevos.length > 0) publicar({ eventos: [...estado.eventos, ...nuevos] });
      mostrar(s, respuesta.ahora);
      return;
    }

    // En la pantalla del equipo, lo que llega junto se muestra de a uno.
    for (const evento of nuevos) {
      baseAnterior = instanteBase(Date.now(), baseAnterior);
      cola.push({ evento, base: baseAnterior });
    }
    if (enCorrida(s)) mostrar(s, respuesta.ahora);
    else {
      cancelar(tSondeo);
      publicar({ ahora: respuesta.ahora });
      pendiente = s;
      // El despertar se arma ya, aunque la pantalla todavía muestre al equipo.
      vigilar(s, respuesta.ahora);
    }
    drenar();
  }

  /**
   * Lee el registro. Si ya hay una lectura en curso de esta misma generación, devuelve esa: quien espera
   * sabe cuándo terminó. Si la en curso es anterior a un `aplicar` (quedó abortada y su respuesta se
   * descarta), se espera a que termine y se hace una lectura nueva: así el registro aplicado siempre
   * recibe la hora del servidor y el despertar se arma.
   */
  function leer(): Promise<void> {
    if (!vivo) return Promise.resolve();
    if (enVuelo) return generacionEnVuelo === generacion ? enVuelo : enVuelo.then(() => leer());
    generacionEnVuelo = generacion;
    const lectura: Promise<void> = leerUnaVez().finally(() => {
      if (enVuelo === lectura) enVuelo = null;
    });
    enVuelo = lectura;
    return lectura;
  }

  async function leerUnaVez(): Promise<void> {
    if (!vivo || leyendo) return;
    leyendo = true;
    const desde = ultimoSeq;
    const mia = generacion;
    const control = new AbortController();
    peticion = control;
    const corte = despues(() => control.abort(), TIEMPO_PETICION_SUSCRIPCION_MS);
    try {
      const respuesta = await Promise.race([
        api.leer(id, desde, control.signal),
        new Promise<never>((_, rechazar) => {
          control.signal.addEventListener('abort', () => rechazar(new ErrorRed()), { once: true });
        }),
      ]);
      // Mientras se leía, el registro llegó por `decidir`: esta respuesta es anterior y se descarta.
      if (!vivo || mia !== generacion) return;
      if (estado.conexion !== 'conectado') publicar({ conexion: 'conectado' });
      recibir(respuesta, desde);
    } catch (e) {
      if (!vivo || mia !== generacion) return;
      if (e instanceof ErrorApi && e.codigo === 'SUSCRIPCION_NO_EXISTE') {
        despertar.detener();
        publicar({ conexion: 'no_existe' });
        return;
      }
      if (agotado) return;
      if (estado.conexion !== 'reconectando') publicar({ conexion: 'reconectando' });
      const s = estado.suscripcion;
      if (s === null || (enCorrida(s) && pendiente === null)) programarSondeo(REINTENTO_RED_SUSCRIPCION_MS);
      else despertar.fallo(); // en `vigilando`, la lectura se repite hasta obtener respuesta
    } finally {
      cancelar(corte);
      if (peticion === control) peticion = null;
      leyendo = false;
    }
  }

  return {
    iniciar() {
      if (vivo) return;
      vivo = true;
      void leer();
    },
    detener() {
      vivo = false;
      peticion?.abort();
      despertar.detener();
      for (const t of temporizadores) clearTimeout(t);
      temporizadores.clear();
    },
    estado: () => estado,
    leer,
    aplicar(s) {
      if (!vivo) return;
      // Una lectura en vuelo es anterior a este registro: no debe pisarlo ni rearmar el aviso.
      generacion += 1;
      peticion?.abort();
      cola = [];
      pendiente = null;
      mostrar(s, null);
    },
    reanudar() {
      if (!vivo) return; // la página ya se desmontó: no se arma nada
      agotado = false;
      procesarPedido = true;
      cancelarVencimiento();
      publicar({ error: null });
      programarSondeo(0);
    },
    ponerError(error) {
      publicar({ error });
    },
    marcarNoExiste() {
      despertar.detener();
      publicar({ conexion: 'no_existe' });
    },
    alVolver() {
      const actual = estado.suscripcion?.estado;
      if (actual === 'vigilando' || actual === 'preparada') void leer();
    },
  };
}
