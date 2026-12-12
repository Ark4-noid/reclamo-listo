'use client';

// Une el motor de lecturas (motorCaso.ts) con React y agrega las acciones de la persona.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Caso, CodigoError, EventoCaso, PasoEnvio, Persona, RespuestaSeguimiento } from '@/contracts';
import { ErrorApi, aprobarCaso, leerCaso, procesarCaso, responderSeguimiento } from './clienteApi';
import {
  ESTADO_INICIAL, crearMotorCaso,
  type ErrorVisible, type EstadoConexion, type EstadoMotor, type MotorCaso,
} from './motorCaso';
import { SIN_CONEXION } from './textos';

export type { ErrorVisible, EstadoConexion } from './motorCaso';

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
  /** Cuándo prevé el servidor el recordatorio; null si no lo dice. */
  seguimientoPrevisto: string | null;
  /** Error que la pantalla debe mostrar: el del caso o uno que ocurrió en esta página. */
  error: ErrorVisible | null;
  envio: EstadoEnvio;
  /** `persona`: solo si el caso no la trae (se pide en la aprobación). */
  aprobar: (persona?: Persona) => Promise<void>;
  /** Muestra un caso que devolvió otra acción (cambio de país, carta editada) y sigue la corrida si la hay. */
  aplicarCaso: (caso: Caso) => void;
  /** Devuelve el texto del error, o null si salió bien. */
  responder: (respuesta: RespuestaSeguimiento) => Promise<string | null>;
  reintentar: () => Promise<void>;
};

const PAUSA_ENVIADO_MS = 1_600;
const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function useCaso(id: string): UseCaso {
  const [estado, setEstado] = useState<EstadoMotor>(ESTADO_INICIAL);
  const [envio, setEnvio] = useState<EstadoEnvio>({ fase: 'inactivo' });
  const motor = useRef<MotorCaso | null>(null);
  const ocupado = useRef(false);

  useEffect(() => {
    const m = crearMotorCaso(id, { leerCaso, procesarCaso }, setEstado);
    motor.current = m;
    setEstado(m.estado());
    m.iniciar();

    const alVolver = () => {
      if (document.visibilityState === 'visible') m.alVolver();
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      m.detener();
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
      if (motor.current === m) motor.current = null;
    };
  }, [id]);

  const aprobar = useCallback(async (persona?: Persona) => {
    const m = motor.current;
    const carta = m?.estado().caso?.carta;
    if (ocupado.current || !m || !carta) return;
    ocupado.current = true; // no admite segundo toque
    setEnvio({ fase: 'enviando' });
    try {
      const respuesta = await aprobarCaso(id, carta.version, persona);
      setEnvio({ fase: 'hecho', pasos: respuesta.pasos });
      await esperar(PAUSA_ENVIADO_MS); // deja ver la lista marcada antes de la confirmación
      m.aplicar(respuesta.caso);
      setEnvio({ fase: 'inactivo' });
    } catch (e) {
      if (!(e instanceof ErrorApi)) {
        setEnvio({ fase: 'fallo', codigo: null, mensaje: SIN_CONEXION });
      } else if (e.codigo === 'ENVIO_EN_CURSO') {
        // Otra petición está enviando: se lee el caso a los 2 s.
        setEnvio({ fase: 'fallo', codigo: e.codigo, mensaje: e.message });
        await esperar(2_000);
        await m.leer();
        setEnvio({ fase: 'inactivo' });
      } else if (e.codigo === 'ESTADO_INVALIDO') {
        setEnvio({ fase: 'inactivo' });
        await m.leer(); // la carta cambió: se recarga el caso
      } else if (e.codigo === 'CASO_NO_EXISTE') {
        setEnvio({ fase: 'inactivo' });
        m.marcarNoExiste();
      } else if (e.codigo === 'CARTA_NO_VALIDA') {
        setEnvio({ fase: 'inactivo' });
        m.ponerError({ codigo: e.codigo, mensaje: e.message });
      } else {
        setEnvio({ fase: 'fallo', codigo: e.codigo, mensaje: e.message });
      }
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const aplicarCaso = useCallback((nuevo: Caso) => {
    const m = motor.current;
    if (!m) return;
    m.aplicar(nuevo);
    // Cambiar el país vuelve a correr al equipo: la página sigue la corrida nueva.
    if (nuevo.estado === 'recibido' || nuevo.estado === 'procesando') m.reanudar();
  }, []);

  const responder = useCallback(async (respuesta: RespuestaSeguimiento) => {
    const m = motor.current;
    if (ocupado.current || !m) return null;
    ocupado.current = true;
    try {
      const r = await responderSeguimiento(id, respuesta);
      m.aplicar(r.caso);
      return null;
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'ESTADO_INVALIDO') {
        await m.leer();
        return null;
      }
      return e instanceof ErrorApi ? e.message : SIN_CONEXION;
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const reintentar = useCallback(async () => {
    const m = motor.current;
    if (ocupado.current || !m) return;
    ocupado.current = true;
    try {
      await procesarCaso(id);
      m.reanudar();
    } catch (e) {
      m.ponerError(e instanceof ErrorApi
        ? { codigo: e.codigo, mensaje: e.message }
        : { codigo: 'ERROR_INTERNO', mensaje: SIN_CONEXION });
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const { caso } = estado;
  const error: ErrorVisible | null = estado.error
    ?? (caso?.estado === 'error' && caso.error ? { codigo: caso.error.codigo, mensaje: caso.error.mensaje } : null);

  return { caso, eventos: estado.eventos, estadoConexion: estado.estadoConexion, seguimientoPrevisto: estado.seguimientoPrevisto, error, envio, aprobar, aplicarCaso, responder, reintentar };
}
