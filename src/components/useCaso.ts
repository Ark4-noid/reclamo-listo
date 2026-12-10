'use client';

// Lecturas del caso (docs/spec/05-ui.md, sección 3):
// - `recibido`: llama una vez a `procesar` y empieza a sondear.
// - `recibido` y `procesando`: lee cada 1 s con `desde=<último seq>`.
// - `enviado`: una lectura programada para la fecha del recordatorio (si faltan 10 minutos o menos)
//   y otra al recuperar el foco.
// - Otros estados: sin sondeo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { mensajeError, type Caso, type CodigoError, type EventoCaso, type PasoEnvio } from '@/contracts';
import { ErrorApi, aprobarCaso, leerCaso, procesarCaso, responderSeguimiento } from './clienteApi';
import { SIN_CONEXION } from './textos';

export type EstadoConexion = 'cargando' | 'conectado' | 'reconectando' | 'no_existe';

export type ErrorVisible = { codigo: CodigoError; mensaje: string };

export type EstadoEnvio =
  | { fase: 'inactivo' }
  | { fase: 'enviando' }
  | { fase: 'hecho'; pasos: PasoEnvio[] }
  /** `codigo` nulo: no hubo respuesta (sin conexión). */
  | { fase: 'fallo'; codigo: CodigoError | null; mensaje: string };

export type UseCaso = {
  caso: Caso | null;
  /** Eventos de la corrida vigente ya mostrados, en orden. */
  eventos: EventoCaso[];
  estadoConexion: EstadoConexion;
  /** Error que la pantalla debe mostrar: el del caso o uno que ocurrió en esta página. */
  error: ErrorVisible | null;
  envio: EstadoEnvio;
  aprobar: () => Promise<void>;
  /** Devuelve el texto del error, o null si salió bien. */
  responder: (respuesta: 'resuelto' | 'sin_respuesta') => Promise<string | null>;
  reintentar: () => Promise<void>;
};

const SONDEO_MS = 1_000;
const REINTENTO_RED_MS = 2_000;
const ENTRE_EVENTOS_MS = 250;
const PAUSA_FINAL_MS = 1_000;
const PAUSA_ENVIADO_MS = 1_600;
const LIMITE_CORRIDA_MS = 110_000;
const VENTANA_SEGUIMIENTO_MS = 10 * 60_000;

const enCorrida = (caso: Caso | null) => caso !== null && (caso.estado === 'recibido' || caso.estado === 'procesando');

type Motor = {
  /** Lee el caso ahora. */
  leer: () => Promise<void>;
  /** Muestra un caso que llegó por otra ruta (aprobar, seguimiento). */
  aplicar: (caso: Caso) => void;
  /** Vuelve a sondear tras un reintento. */
  reanudar: () => void;
};

export function useCaso(id: string): UseCaso {
  const [caso, setCaso] = useState<Caso | null>(null);
  const [eventos, setEventos] = useState<EventoCaso[]>([]);
  const [estadoConexion, setEstadoConexion] = useState<EstadoConexion>('cargando');
  const [errorLocal, setErrorLocal] = useState<ErrorVisible | null>(null);
  const [envio, setEnvio] = useState<EstadoEnvio>({ fase: 'inactivo' });

  const motor = useRef<Motor | null>(null);
  const casoVisible = useRef<Caso | null>(null);
  const ocupado = useRef(false);

  useEffect(() => {
    let vivo = true;
    const control = new AbortController();
    const temporizadores = new Set<ReturnType<typeof setTimeout>>();

    let visible: Caso | null = null;      // el caso que la pantalla muestra
    let pendiente: Caso | null = null;    // caso final, a la espera de que se muestren sus eventos
    let runId: string | null | undefined; // corrida de los eventos mostrados
    let ultimoSeq = 0;
    let cola: EventoCaso[] = [];
    let drenando = false;
    let leyendo = false;
    let procesarPedido = false;
    let inicioCorrida: number | null = null;
    let agotado = false;
    let desfase = 0;                      // hora del servidor − hora del navegador
    let tSondeo: ReturnType<typeof setTimeout> | undefined;
    let tSeguimiento: ReturnType<typeof setTimeout> | undefined;

    const despues = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        temporizadores.delete(t);
        if (vivo) fn();
      }, ms);
      temporizadores.add(t);
      return t;
    };
    const cancelar = (t: ReturnType<typeof setTimeout> | undefined) => {
      if (t === undefined) return;
      clearTimeout(t);
      temporizadores.delete(t);
    };
    const programarSondeo = (ms: number) => {
      cancelar(tSondeo);
      tSondeo = despues(() => void leer(), ms);
    };

    function programarSeguimiento(c: Caso) {
      cancelar(tSeguimiento);
      tSeguimiento = undefined;
      if (c.estado !== 'enviado' || !c.seguimiento) return;
      const falta = Date.parse(c.seguimiento.programadoPara) - (Date.now() + desfase);
      if (falta > VENTANA_SEGUIMIENTO_MS) return;
      tSeguimiento = despues(() => void leer(), Math.max(falta + 500, SONDEO_MS));
    }

    function pedirProcesar() {
      if (procesarPedido) return;
      procesarPedido = true;
      procesarCaso(id).then(
        () => { if (vivo) programarSondeo(0); },
        (e: unknown) => {
          if (!vivo) return;
          if (!(e instanceof ErrorApi)) {
            procesarPedido = false; // sin conexión: la próxima lectura lo intenta otra vez
            return;
          }
          // `CASO_NO_EXISTE` lo resuelve la lectura; el resto se muestra.
          if (e.codigo !== 'CASO_NO_EXISTE') setErrorLocal({ codigo: e.codigo, mensaje: e.message });
        },
      );
    }

    function mostrar(c: Caso) {
      visible = c;
      casoVisible.current = c;
      setCaso(c);
      if (c.estado === 'recibido') pedirProcesar();
      if (enCorrida(c)) {
        if (!agotado) programarSondeo(SONDEO_MS);
      } else {
        cancelar(tSondeo);
      }
      programarSeguimiento(c);
    }

    function drenar() {
      if (drenando) return;
      drenando = true;
      const paso = () => {
        const evento = cola.shift();
        if (evento) {
          setEventos(previos => [...previos, evento]);
          despues(paso, ENTRE_EVENTOS_MS);
          return;
        }
        drenando = false;
        if (!pendiente) return;
        // Un segundo con todo en verde antes de pasar a la carta.
        const final = pendiente;
        pendiente = null;
        despues(() => mostrar(final), final.estado === 'listo_para_aprobar' ? PAUSA_FINAL_MS : ENTRE_EVENTOS_MS);
      };
      paso();
    }

    function recibir(respuesta: { caso: Caso; eventos: EventoCaso[]; ahora: string }, desdePedido: number) {
      const c = respuesta.caso;
      const ahoraServidor = Date.parse(respuesta.ahora);
      if (Number.isFinite(ahoraServidor)) desfase = ahoraServidor - Date.now();

      // Corrida nueva (reintento): los eventos anteriores ya no valen.
      if (runId !== undefined && c.runId !== runId) {
        runId = c.runId;
        ultimoSeq = 0;
        cola = [];
        pendiente = null;
        inicioCorrida = null;
        setEventos([]);
        if (desdePedido > 0) {
          programarSondeo(0); // pedimos desde un seq de la corrida vieja: se lee completa
          return;
        }
      }
      const primera = runId === undefined || visible === null;
      runId = c.runId;

      const nuevos = respuesta.eventos
        .filter(e => e.runId === c.runId && e.seq > ultimoSeq)
        .sort((a, b) => a.seq - b.seq);
      const ultimo = nuevos.at(-1);
      if (ultimo) ultimoSeq = ultimo.seq;

      // 110 s sin terminar: se muestra TIEMPO_AGOTADO.
      if (c.estado === 'procesando') {
        if (inicioCorrida === null) {
          const primero = respuesta.eventos.find(e => e.runId === c.runId && e.seq === 1);
          inicioCorrida = primero ? Date.parse(primero.ts) : ahoraServidor;
        }
        if (ahoraServidor - inicioCorrida > LIMITE_CORRIDA_MS) {
          agotado = true;
          setErrorLocal({ codigo: 'TIEMPO_AGOTADO', mensaje: mensajeError('TIEMPO_AGOTADO', c.pais) });
        }
      }

      // Primera lectura, o una pantalla que no es la del equipo: sin animación.
      if (primera || !enCorrida(visible)) {
        if (nuevos.length > 0) setEventos(previos => [...previos, ...nuevos]);
        mostrar(c);
        return;
      }

      // En la pantalla del equipo, lo que llega junto se muestra con 250 ms de separación.
      cola.push(...nuevos);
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
      try {
        const respuesta = await leerCaso(id, desde, control.signal);
        if (!vivo) return;
        setEstadoConexion('conectado');
        recibir(respuesta, desde);
      } catch (e) {
        if (!vivo || control.signal.aborted) return;
        if (e instanceof ErrorApi && e.codigo === 'CASO_NO_EXISTE') {
          setEstadoConexion('no_existe');
          return;
        }
        // Falla de red: aviso discreto y se sigue intentando mientras haga falta.
        setEstadoConexion('reconectando');
        if (visible === null || (enCorrida(visible) && !agotado && pendiente === null)) programarSondeo(REINTENTO_RED_MS);
      } finally {
        leyendo = false;
      }
    }

    const alVolver = () => {
      if (document.visibilityState === 'visible' && visible?.estado === 'enviado') void leer();
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);

    motor.current = {
      leer,
      aplicar(c) {
        cola = [];
        pendiente = null;
        mostrar(c);
      },
      reanudar() {
        agotado = false;
        inicioCorrida = null;
        procesarPedido = true;
        programarSondeo(0);
      },
    };

    void leer();

    return () => {
      vivo = false;
      control.abort();
      for (const t of temporizadores) clearTimeout(t);
      temporizadores.clear();
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
      motor.current = null;
      casoVisible.current = null;
    };
  }, [id]);

  const aprobar = useCallback(async () => {
    const actual = casoVisible.current;
    if (ocupado.current || !actual?.carta) return;
    ocupado.current = true; // no admite segundo toque
    setEnvio({ fase: 'enviando' });
    try {
      const respuesta = await aprobarCaso(id, actual.carta.version);
      setEnvio({ fase: 'hecho', pasos: respuesta.pasos });
      // Deja ver la lista marcada antes de pasar a la confirmación.
      await new Promise(r => setTimeout(r, PAUSA_ENVIADO_MS));
      motor.current?.aplicar(respuesta.caso);
      setEnvio({ fase: 'inactivo' });
    } catch (e) {
      if (!(e instanceof ErrorApi)) {
        setEnvio({ fase: 'fallo', codigo: null, mensaje: SIN_CONEXION });
      } else if (e.codigo === 'ENVIO_EN_CURSO') {
        // Otra petición está enviando: se lee el caso a los 2 s.
        setEnvio({ fase: 'fallo', codigo: e.codigo, mensaje: e.message });
        await new Promise(r => setTimeout(r, 2_000));
        await motor.current?.leer();
        setEnvio({ fase: 'inactivo' });
      } else if (e.codigo === 'ESTADO_INVALIDO') {
        setEnvio({ fase: 'inactivo' });
        await motor.current?.leer(); // la carta cambió: se recarga el caso
      } else if (e.codigo === 'CARTA_NO_VALIDA' || e.codigo === 'CASO_NO_EXISTE') {
        setEnvio({ fase: 'inactivo' });
        if (e.codigo === 'CASO_NO_EXISTE') setEstadoConexion('no_existe');
        else setErrorLocal({ codigo: e.codigo, mensaje: e.message });
      } else {
        setEnvio({ fase: 'fallo', codigo: e.codigo, mensaje: e.message });
      }
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const responder = useCallback(async (respuesta: 'resuelto' | 'sin_respuesta') => {
    if (ocupado.current) return null;
    ocupado.current = true;
    try {
      const r = await responderSeguimiento(id, respuesta);
      motor.current?.aplicar(r.caso);
      return null;
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'ESTADO_INVALIDO') {
        await motor.current?.leer();
        return null;
      }
      return e instanceof ErrorApi ? e.message : SIN_CONEXION;
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const reintentar = useCallback(async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      await procesarCaso(id);
      setErrorLocal(null);
      motor.current?.reanudar();
    } catch (e) {
      setErrorLocal(e instanceof ErrorApi
        ? { codigo: e.codigo, mensaje: e.message }
        : { codigo: 'ERROR_INTERNO', mensaje: SIN_CONEXION });
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const error: ErrorVisible | null = errorLocal
    ?? (caso?.estado === 'error' && caso.error ? { codigo: caso.error.codigo, mensaje: caso.error.mensaje } : null);

  return { caso, eventos, estadoConexion, error, envio, aprobar, responder, reintentar };
}
