'use client';

// Une el motor de lecturas (motorSuscripcion.ts) y las acciones (accionesSuscripcion.ts) con React.
// Toda la lógica vive en esos dos módulos; al desmontar o cambiar de id, ambos se detienen.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EventoCaso, Fecha, OpcionDecision } from '@/contracts';
import { crearAccionesSuscripcion, type AccionesSuscripcion, type EstadoDecision } from './accionesSuscripcion';
import { decidirSuscripcion, enviarContacto, leerSuscripcion, procesarSuscripcion } from './clienteSuscripcion';
import { enviarContactoSuscripcion, type ResultadoContacto } from './contactoSuscripcion';
import {
  ESTADO_INICIAL_SUSCRIPCION, crearMotorSuscripcion,
  type ConexionSuscripcion, type ErrorVisibleSuscripcion, type EstadoMotorSuscripcion, type MotorSuscripcion,
} from './motorSuscripcion';
import type { ContactoPeticion, SuscripcionVista } from './vistaSuscripcion';

export type { EstadoDecision } from './accionesSuscripcion';

export type UseSuscripcion = {
  suscripcion: SuscripcionVista | null;
  eventos: EventoCaso[];
  conexion: ConexionSuscripcion;
  /** Hora del servidor de la última lectura. */
  ahora: string | null;
  error: ErrorVisibleSuscripcion | null;
  decision: EstadoDecision;
  decidir: (opcion: OpcionDecision) => Promise<void>;
  /** Repite la corrida; con `fecha`, usando la que escribió la persona. Devuelve el texto del error o null. */
  procesar: (fecha?: Fecha) => Promise<string | null>;
  /** R7: a quién avisar. Pasa `preparada` a `vigilando`. */
  darContacto: (contacto: ContactoPeticion) => Promise<ResultadoContacto>;
};

const SIN_DECISION: EstadoDecision = { fase: 'inactivo' };

export function useSuscripcion(id: string): UseSuscripcion {
  const [estado, setEstado] = useState<EstadoMotorSuscripcion>(ESTADO_INICIAL_SUSCRIPCION);
  const [decision, setDecision] = useState<EstadoDecision>(SIN_DECISION);
  const acciones = useRef<AccionesSuscripcion | null>(null);
  const motorActual = useRef<MotorSuscripcion | null>(null);

  useEffect(() => {
    const motor = crearMotorSuscripcion(id, { leer: leerSuscripcion, procesar: x => procesarSuscripcion(x) }, setEstado);
    const a = crearAccionesSuscripcion(id, motor, { decidir: decidirSuscripcion, procesar: procesarSuscripcion }, setDecision);
    acciones.current = a;
    motorActual.current = motor;
    setEstado(motor.estado());
    setDecision(SIN_DECISION);
    motor.iniciar();

    const alVolver = () => {
      if (document.visibilityState === 'visible') motor.alVolver();
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      a.detener();
      motor.detener();
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
      if (acciones.current === a) acciones.current = null;
      if (motorActual.current === motor) motorActual.current = null;
    };
  }, [id]);

  const decidir = useCallback((opcion: OpcionDecision) => acciones.current?.decidir(opcion) ?? Promise.resolve(), []);
  const procesar = useCallback((fecha?: Fecha) => acciones.current?.procesar(fecha) ?? Promise.resolve(null), []);
  const darContacto = useCallback((contacto: ContactoPeticion): Promise<ResultadoContacto> => {
    const motor = motorActual.current;
    if (!motor) return Promise.resolve({ ok: false, mensaje: '' });
    return enviarContactoSuscripcion(id, contacto, motor, enviarContacto);
  }, [id]);

  const { suscripcion } = estado;
  const error: ErrorVisibleSuscripcion | null = estado.error
    ?? (suscripcion?.estado === 'error' && suscripcion.error ? { codigo: suscripcion.error.codigo, mensaje: suscripcion.error.mensaje } : null);

  return { suscripcion, eventos: estado.eventos, conexion: estado.conexion, ahora: estado.ahora, error, decision, decidir, procesar, darContacto };
}
