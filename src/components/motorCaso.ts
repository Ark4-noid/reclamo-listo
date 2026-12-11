// Motor de lecturas del caso (docs/spec/05-ui.md, sección 3). Sin React ni DOM: usa solo
// temporizadores y la API que recibe, para poder probarse con temporizadores simulados.
// - `recibido`: llama una vez a `procesar` y empieza a sondear.
// - `recibido` y `procesando`: lee cada 1 s con `desde=<último seq>`.
// - `enviado`: una lectura programada para la fecha del recordatorio (si faltan 10 minutos o menos)
//   y otra al recuperar el foco.
// - Otros estados: sin sondeo.
import { mensajeError, type Caso, type CasoConEventos, type CodigoError, type EventoCaso } from '@/contracts';
import { ErrorApi, ErrorRed } from './clienteApi';
import { preguntasVuelo } from '@/services/vuelos/datos';
import { leerSeguimientoPrevisto } from './recordatorio';
import { ENTRE_EVENTOS_MS, esperaTras, instanteBase, type EventoEnCola } from './ritmoEventos';

export { ENTRE_EVENTOS_MS } from './ritmoEventos';

export type EstadoConexion = 'cargando' | 'conectado' | 'reconectando' | 'no_existe';

export type ErrorVisible = { codigo: CodigoError; mensaje: string };

export type EstadoMotor = {
  caso: Caso | null;
  /** Eventos de la corrida vigente ya mostrados, en orden. */
  eventos: EventoCaso[];
  estadoConexion: EstadoConexion;
  /** Cuándo prevé el servidor el recordatorio, si lo dice. */
  seguimientoPrevisto: string | null;
  /** Error ocurrido en esta página (no el que trae el caso). */
  error: ErrorVisible | null;
};

export type ApiCaso = {
  leerCaso: (id: string, desde: number, signal?: AbortSignal) => Promise<CasoConEventos>;
  procesarCaso: (id: string) => Promise<unknown>;
};

export type MotorCaso = {
  iniciar: () => void;
  detener: () => void;
  estado: () => EstadoMotor;
  /** Lee el caso ahora. */
  leer: () => Promise<void>;
  /** Muestra un caso que llegó por otra ruta (aprobar, seguimiento). */
  aplicar: (caso: Caso) => void;
  /** Vuelve a sondear tras un reintento aceptado por `procesar`. */
  reanudar: () => void;
  ponerError: (error: ErrorVisible | null) => void;
  marcarNoExiste: () => void;
  /** La página recuperó el foco. */
  alVolver: () => void;
};

export const SONDEO_MS = 1_000;
export const REINTENTO_RED_MS = 2_000;
export const PAUSA_FINAL_MS = 1_000;
export const LIMITE_CORRIDA_MS = 110_000;
export const TIEMPO_PETICION_MS = 8_000;
export const VENTANA_SEGUIMIENTO_MS = 10 * 60_000;

export const ESTADO_INICIAL: EstadoMotor = { caso: null, eventos: [], estadoConexion: 'cargando', seguimientoPrevisto: null, error: null };

/**
 * Un vuelo con preguntas pendientes no se procesa todavía: el servidor respondería 422 (faltan datos).
 * Primero se pregunta; la pantalla pide `procesar` al enviar las respuestas.
 */
const faltanDatosAntes = (caso: Caso) => caso.tipo === 'vuelo' && preguntasVuelo(caso).length > 0;

const enCorrida = (caso: Caso | null) => caso !== null && (caso.estado === 'recibido' || caso.estado === 'procesando');

type Temporizador = ReturnType<typeof setTimeout>;

export function crearMotorCaso(id: string, api: ApiCaso, alCambiar: (estado: EstadoMotor) => void): MotorCaso {
  let vivo = false;
  let estado: EstadoMotor = ESTADO_INICIAL;
  const temporizadores = new Set<Temporizador>();

  let pendiente: Caso | null = null;    // caso final, a la espera de que se muestren sus eventos
  let runId: string | null | undefined; // corrida de los eventos mostrados
  let ultimoSeq = 0;
  let cola: EventoEnCola[] = [];
  let baseAnterior: number | null = null; // ritmo de referencia del último evento encolado
  let drenando = false;
  let leyendo = false;
  let peticion: AbortController | null = null;
  let procesarPedido = false;
  let inicioCorrida: number | null = null; // en hora del servidor
  let agotado = false;
  let desfase = 0;                         // hora del servidor − hora del navegador
  let tSondeo: Temporizador | undefined;
  let tSeguimiento: Temporizador | undefined;
  let tVence: Temporizador | undefined;

  const publicar = (cambios: Partial<EstadoMotor>) => {
    estado = { ...estado, ...cambios };
    if (vivo) alCambiar(estado);
  };
  const ahoraServidor = () => Date.now() + desfase;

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

  // --- Vencimiento de la corrida: no depende de que las lecturas respondan -----------------

  function vencer() {
    tVence = undefined;
    if (!enCorrida(estado.caso) || pendiente !== null || agotado) return;
    agotado = true;
    cancelar(tSondeo);
    peticion?.abort(); // una lectura colgada no debe bloquear el reintento
    publicar({ error: { codigo: 'TIEMPO_AGOTADO', mensaje: mensajeError('TIEMPO_AGOTADO', estado.caso?.pais) } });
  }

  function cancelarVencimiento() {
    cancelar(tVence);
    tVence = undefined;
  }

  /** Arma (o rearma) el aviso de 110 s contados desde el inicio de la corrida. */
  function armarVencimiento(inicio: number) {
    inicioCorrida = inicio;
    cancelarVencimiento();
    tVence = despues(vencer, Math.max(inicio + LIMITE_CORRIDA_MS - ahoraServidor(), 0));
  }

  // --- Seguimiento ------------------------------------------------------------------------

  function programarSeguimiento(c: Caso, minimoMs: number = SONDEO_MS) {
    cancelar(tSeguimiento);
    tSeguimiento = undefined;
    if (c.estado !== 'enviado' || !c.seguimiento) return;
    const falta = Date.parse(c.seguimiento.programadoPara) - ahoraServidor();
    if (falta > VENTANA_SEGUIMIENTO_MS) return;
    tSeguimiento = despues(() => void leer(), Math.max(falta + 500, minimoMs));
  }

  // --- Corrida ----------------------------------------------------------------------------

  function pedirProcesar() {
    if (procesarPedido) return;
    procesarPedido = true;
    api.procesarCaso(id).then(
      () => { if (vivo) programarSondeo(0); },
      (e: unknown) => {
        if (!vivo) return;
        if (!(e instanceof ErrorApi)) {
          procesarPedido = false; // sin conexión: la próxima lectura lo intenta otra vez
          return;
        }
        // `CASO_NO_EXISTE` lo resuelve la lectura; el resto se muestra.
        if (e.codigo !== 'CASO_NO_EXISTE') publicar({ error: { codigo: e.codigo, mensaje: e.message } });
      },
    );
  }

  function mostrar(c: Caso) {
    publicar({ caso: c });
    if (c.estado === 'recibido' && !faltanDatosAntes(c)) pedirProcesar();
    if (enCorrida(c)) {
      if (!agotado) programarSondeo(SONDEO_MS);
    } else {
      cancelar(tSondeo);
      cancelarVencimiento();
    }
    programarSeguimiento(c);
  }

  function drenar() {
    if (drenando) return;
    drenando = true;
    const paso = () => {
      const actual = cola.shift();
      if (actual) {
        publicar({ eventos: [...estado.eventos, actual.evento] });
        // Los pasos de «Escribir» se quedan a la vista un poco más (ritmoEventos.ts).
        despues(paso, esperaTras(actual, Date.now(), cola));
        return;
      }
      drenando = false;
      if (!pendiente) return;
      // Un segundo con todo en verde antes de pasar a la carta.
      const final = pendiente;
      despues(() => {
        if (pendiente !== final) return;
        pendiente = null;
        mostrar(final);
      }, final.estado === 'listo_para_aprobar' ? PAUSA_FINAL_MS : ENTRE_EVENTOS_MS);
    };
    paso();
  }

  function recibir(respuesta: CasoConEventos, desdePedido: number) {
    const c = respuesta.caso;
    const horaServidor = Date.parse(respuesta.ahora);
    if (Number.isFinite(horaServidor)) desfase = horaServidor - Date.now();
    const previsto = leerSeguimientoPrevisto(respuesta);
    if (previsto !== estado.seguimientoPrevisto) publicar({ seguimientoPrevisto: previsto });

    // Corrida nueva (reintento): los eventos anteriores ya no valen.
    if (runId !== undefined && c.runId !== runId) {
      runId = c.runId;
      ultimoSeq = 0;
      cola = [];
      pendiente = null;
      inicioCorrida = null;
      cancelarVencimiento();
      publicar({ eventos: [] });
      if (desdePedido > 0) {
        programarSondeo(0); // pedimos desde un seq de la corrida vieja: se lee completa
        return;
      }
    }
    const primera = runId === undefined || estado.caso === null;
    runId = c.runId;

    const nuevos = respuesta.eventos
      .filter(e => e.runId === c.runId && e.seq > ultimoSeq)
      .sort((a, b) => a.seq - b.seq);
    const ultimo = nuevos.at(-1);
    if (ultimo) ultimoSeq = ultimo.seq;

    // 110 s sin terminar: TIEMPO_AGOTADO. El aviso queda armado aunque no llegue otra respuesta.
    if (!enCorrida(c)) {
      cancelarVencimiento();
    } else if (inicioCorrida === null) {
      const primero = respuesta.eventos.find(e => e.runId === c.runId && e.seq === 1);
      const inicio = primero ? Date.parse(primero.ts) : Number.NaN;
      armarVencimiento(Number.isFinite(inicio) ? inicio : ahoraServidor());
      if (ahoraServidor() - (inicioCorrida ?? 0) >= LIMITE_CORRIDA_MS) vencer();
    }

    // Primera lectura, o una pantalla que no es la del equipo: sin animación.
    if (primera || !enCorrida(estado.caso)) {
      if (nuevos.length > 0) publicar({ eventos: [...estado.eventos, ...nuevos] });
      mostrar(c);
      return;
    }

    // En la pantalla del equipo, lo que llega junto se muestra con 250 ms de separación.
    for (const evento of nuevos) {
      baseAnterior = instanteBase(Date.now(), baseAnterior);
      cola.push({ evento, base: baseAnterior });
    }
    if (enCorrida(c)) mostrar(c);
    else {
      cancelar(tSondeo);
      pendiente = c;
    }
    drenar();
  }

  async function leer(): Promise<void> {
    if (!vivo || leyendo) return;
    leyendo = true;
    const desde = ultimoSeq;
    const control = new AbortController();
    peticion = control;
    // Una petición colgada se corta y cuenta como falla de red.
    const corte = despues(() => control.abort(), TIEMPO_PETICION_MS);
    try {
      const respuesta = await Promise.race([
        api.leerCaso(id, desde, control.signal),
        new Promise<never>((_, rechazar) => {
          control.signal.addEventListener('abort', () => rechazar(new ErrorRed()), { once: true });
        }),
      ]);
      if (!vivo) return;
      if (estado.estadoConexion !== 'conectado') publicar({ estadoConexion: 'conectado' });
      recibir(respuesta, desde);
    } catch (e) {
      if (!vivo) return;
      if (e instanceof ErrorApi && e.codigo === 'CASO_NO_EXISTE') {
        publicar({ estadoConexion: 'no_existe' });
        return;
      }
      if (agotado) return;
      // Falla de red: aviso discreto y se sigue intentando mientras haga falta.
      if (estado.estadoConexion !== 'reconectando') publicar({ estadoConexion: 'reconectando' });
      const c = estado.caso;
      if (c === null || (enCorrida(c) && pendiente === null)) programarSondeo(REINTENTO_RED_MS);
      // En `enviado`, la lectura del recordatorio se repite hasta obtener respuesta.
      else if (c.estado === 'enviado') programarSeguimiento(c, REINTENTO_RED_MS);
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
      for (const t of temporizadores) clearTimeout(t);
      temporizadores.clear();
    },
    estado: () => estado,
    leer,
    aplicar(c) {
      cola = [];
      pendiente = null;
      mostrar(c);
    },
    reanudar() {
      agotado = false;
      procesarPedido = true;
      publicar({ error: null });
      // El plazo vuelve a contar desde ahora; si la corrida es nueva, se recalcula con su inicio.
      if (enCorrida(estado.caso)) armarVencimiento(ahoraServidor());
      else inicioCorrida = null;
      programarSondeo(0);
    },
    ponerError(error) {
      publicar({ error });
    },
    marcarNoExiste() {
      publicar({ estadoConexion: 'no_existe' });
    },
    alVolver() {
      if (estado.caso?.estado === 'enviado') void leer();
    },
  };
}
