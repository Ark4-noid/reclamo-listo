'use client';

// Une el motor de lecturas (motorSuscripcion.ts) con React y agrega las acciones de la persona.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CodigoError, EventoCaso, Fecha, OpcionDecision, Suscripcion } from '@/contracts';
import { ErrorApi } from '../clienteApi';
import { SIN_CONEXION } from '../textos';
import { decidirSuscripcion, leerSuscripcion, procesarSuscripcion } from './clienteSuscripcion';
import {
  ESTADO_INICIAL_SUSCRIPCION, crearMotorSuscripcion,
  type ConexionSuscripcion, type ErrorVisibleSuscripcion, type EstadoMotorSuscripcion, type MotorSuscripcion,
} from './motorSuscripcion';

export type EstadoDecision =
  | { fase: 'inactivo' }
  | { fase: 'enviando'; opcion: OpcionDecision }
  /** `codigo` nulo: no hubo respuesta. `opcion`: la que se puede repetir. */
  | { fase: 'fallo'; opcion: OpcionDecision; codigo: CodigoError | null; mensaje: string };

export type UseSuscripcion = {
  suscripcion: Suscripcion | null;
  eventos: EventoCaso[];
  conexion: ConexionSuscripcion;
  /** Hora del servidor de la última lectura. */
  ahora: string | null;
  error: ErrorVisibleSuscripcion | null;
  decision: EstadoDecision;
  decidir: (opcion: OpcionDecision) => Promise<void>;
  /** Repite la corrida; con `fecha`, usando la que escribió la persona. Devuelve el texto del error o null. */
  procesar: (fecha?: Fecha) => Promise<string | null>;
};

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function useSuscripcion(id: string): UseSuscripcion {
  const [estado, setEstado] = useState<EstadoMotorSuscripcion>(ESTADO_INICIAL_SUSCRIPCION);
  const [decision, setDecision] = useState<EstadoDecision>({ fase: 'inactivo' });
  const motor = useRef<MotorSuscripcion | null>(null);
  const ocupado = useRef(false);

  useEffect(() => {
    const m = crearMotorSuscripcion(id, { leer: leerSuscripcion, procesar: x => procesarSuscripcion(x) }, setEstado);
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

  const decidir = useCallback(async (opcion: OpcionDecision) => {
    const m = motor.current;
    if (ocupado.current || !m) return;
    ocupado.current = true; // no admite segundo toque
    setDecision({ fase: 'enviando', opcion });
    try {
      const respuesta = await decidirSuscripcion(id, opcion);
      m.aplicar(respuesta.suscripcion);
      setDecision({ fase: 'inactivo' });
    } catch (e) {
      if (!(e instanceof ErrorApi)) {
        setDecision({ fase: 'fallo', opcion, codigo: null, mensaje: SIN_CONEXION });
      } else if (e.codigo === 'ENVIO_EN_CURSO') {
        // Otra pestaña está en eso: se lee el registro a los 2 s.
        setDecision({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: 'Estamos en eso.' });
        await esperar(2_000);
        await m.leer();
        setDecision(d => (d.fase === 'fallo' && d.codigo === 'ENVIO_EN_CURSO' ? { fase: 'inactivo' } : d));
      } else if (e.codigo === 'DECISION_YA_TOMADA' || e.codigo === 'ESTADO_INVALIDO') {
        // Ya hay una decisión registrada: manda lo que diga el registro.
        await m.leer();
        const actual = m.estado().suscripcion;
        const aMedias = actual?.decision?.opcion === 'cancelar' && actual.estado !== 'solicitud_enviada';
        setDecision(aMedias
          ? { fase: 'fallo', opcion: 'cancelar', codigo: 'DECISION_YA_TOMADA', mensaje: 'Estamos terminando de enviar tu solicitud.' }
          : { fase: 'inactivo' });
      } else if (e.codigo === 'SUSCRIPCION_NO_EXISTE') {
        setDecision({ fase: 'inactivo' });
        m.marcarNoExiste();
      } else if (e.codigo === 'CORREO_FALLO') {
        setDecision({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: 'No pudimos completar el paso. Inténtalo de nuevo.' });
      } else {
        setDecision({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: e.message });
      }
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const procesar = useCallback(async (fecha?: Fecha) => {
    const m = motor.current;
    if (ocupado.current || !m) return null;
    ocupado.current = true;
    try {
      await procesarSuscripcion(id, fecha);
      m.reanudar();
      return null;
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'SUSCRIPCION_NO_EXISTE') {
        m.marcarNoExiste();
        return null;
      }
      return e instanceof ErrorApi ? e.message : SIN_CONEXION;
    } finally {
      ocupado.current = false;
    }
  }, [id]);

  const { suscripcion } = estado;
  const error: ErrorVisibleSuscripcion | null = estado.error
    ?? (suscripcion?.estado === 'error' && suscripcion.error ? { codigo: suscripcion.error.codigo, mensaje: suscripcion.error.mensaje } : null);

  return { suscripcion, eventos: estado.eventos, conexion: estado.conexion, ahora: estado.ahora, error, decision, decidir, procesar };
}
