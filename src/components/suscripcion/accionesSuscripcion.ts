// Acciones de la persona sobre el registro: decidir y repetir la corrida. Sin React, para poder
// probarlas con temporizadores simulados. `detener` invalida todo lo que esté en curso: tras
// desmontar la página no queda ninguna espera viva ni se toca el motor.
import type { CodigoError, Fecha, OpcionDecision, Suscripcion } from '@/contracts';
import { ErrorApi } from '../clienteApi';
import { SIN_CONEXION } from '../textos';
import type { MotorSuscripcion } from './motorSuscripcion';

export type EstadoDecision =
  | { fase: 'inactivo' }
  | { fase: 'enviando'; opcion: OpcionDecision }
  /** Hay una decisión registrada y todavía no se pudo leer cuál: ninguna opción se puede tocar. */
  | { fase: 'comprobando'; opcion: OpcionDecision }
  /** `codigo` nulo: no hubo respuesta. `opcion`: la que se puede repetir. */
  | { fase: 'fallo'; opcion: OpcionDecision; codigo: CodigoError | null; mensaje: string };

export type ApiAcciones = {
  decidir: (id: string, opcion: OpcionDecision) => Promise<{ suscripcion: Suscripcion }>;
  procesar: (id: string, fecha?: Fecha) => Promise<unknown>;
};

export type AccionesSuscripcion = {
  decidir: (opcion: OpcionDecision) => Promise<void>;
  /** Repite la corrida; con `fecha`, usando la que escribió la persona. Devuelve el texto del error o null. */
  procesar: (fecha?: Fecha) => Promise<string | null>;
  detener: () => void;
};

/** Otra pestaña está enviando: se lee el registro pasado este tiempo. */
export const ESPERA_ENVIO_EN_CURSO_MS = 2_000;
/** Entre dos intentos de leer el registro cuando la lectura falla. */
export const REINTENTO_LECTURA_MS = 2_000;

export function crearAccionesSuscripcion(
  id: string,
  motor: MotorSuscripcion,
  api: ApiAcciones,
  alCambiar: (decision: EstadoDecision) => void,
): AccionesSuscripcion {
  let vivo = true;
  let ocupado = false;
  let soltarEspera: (() => void) | null = null;

  const publicar = (nueva: EstadoDecision) => {
    if (vivo) alCambiar(nueva);
  };

  /** Espera que `detener` corta en el acto. */
  const esperar = (ms: number) => new Promise<void>(resolver => {
    const t = setTimeout(() => {
      soltarEspera = null;
      resolver();
    }, ms);
    soltarEspera = () => {
      clearTimeout(t);
      soltarEspera = null;
      resolver();
    };
  });

  /**
   * Lee el registro hasta que el servidor responda. `motor.leer` absorbe los fallos y deja la
   * conexión en «reconectando»: mientras siga así, el registro en pantalla es el de antes y no
   * sirve para decidir qué botones mostrar. Devuelve false si la página se desmontó o el registro no existe.
   */
  const leerHastaSaber = async (): Promise<boolean> => {
    for (;;) {
      await motor.leer();
      if (!vivo) return false;
      const e = motor.estado();
      if (e.conexion === 'no_existe') return false;
      if (e.conexion === 'conectado') return true;
      await esperar(REINTENTO_LECTURA_MS);
      if (!vivo) return false;
    }
  };

  return {
    async decidir(opcion) {
      if (!vivo || ocupado) return;
      ocupado = true; // no admite segundo toque
      publicar({ fase: 'enviando', opcion });
      try {
        const respuesta = await api.decidir(id, opcion);
        if (!vivo) return;
        motor.aplicar(respuesta.suscripcion);
        publicar({ fase: 'inactivo' });
      } catch (e) {
        if (!vivo) return;
        if (!(e instanceof ErrorApi)) {
          publicar({ fase: 'fallo', opcion, codigo: null, mensaje: SIN_CONEXION });
        } else if (e.codigo === 'ENVIO_EN_CURSO') {
          publicar({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: 'Estamos en eso.' });
          await esperar(ESPERA_ENVIO_EN_CURSO_MS);
          if (!vivo) return;
          if (!(await leerHastaSaber())) return;
          publicar({ fase: 'inactivo' });
        } else if (e.codigo === 'DECISION_YA_TOMADA' || e.codigo === 'ESTADO_INVALIDO') {
          // Ya hay una decisión registrada: manda lo que diga el registro. Hasta leerlo, nada se puede tocar.
          publicar({ fase: 'comprobando', opcion });
          if (!(await leerHastaSaber())) return;
          const actual = motor.estado().suscripcion;
          const aMedias = actual?.decision?.opcion === 'cancelar' && actual.estado !== 'solicitud_enviada';
          publicar(aMedias
            ? { fase: 'fallo', opcion: 'cancelar', codigo: 'DECISION_YA_TOMADA', mensaje: 'Estamos terminando de enviar tu solicitud.' }
            : { fase: 'inactivo' });
        } else if (e.codigo === 'SUSCRIPCION_NO_EXISTE') {
          publicar({ fase: 'inactivo' });
          motor.marcarNoExiste();
        } else if (e.codigo === 'CORREO_FALLO') {
          publicar({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: 'No pudimos completar el paso. Inténtalo de nuevo.' });
        } else {
          publicar({ fase: 'fallo', opcion, codigo: e.codigo, mensaje: e.message });
        }
      } finally {
        ocupado = false;
      }
    },

    async procesar(fecha) {
      if (!vivo || ocupado) return null;
      ocupado = true;
      try {
        await api.procesar(id, fecha);
        if (vivo) motor.reanudar();
        return null;
      } catch (e) {
        if (!vivo) return null;
        if (e instanceof ErrorApi && e.codigo === 'SUSCRIPCION_NO_EXISTE') {
          motor.marcarNoExiste();
          return null;
        }
        if (e instanceof ErrorApi && e.codigo === 'SIN_REINTENTOS') {
          // Cambia la salida de la pantalla (ya no hay «Intentar de nuevo»): se publica con su código.
          motor.ponerError({ codigo: e.codigo, mensaje: e.message });
          return null;
        }
        return e instanceof ErrorApi ? e.message : SIN_CONEXION;
      } finally {
        ocupado = false;
      }
    },

    detener() {
      vivo = false;
      soltarEspera?.();
    },
  };
}
