// Secuencias de la revisión del PR #45, con el motor real: agotar los reintentos y un 409 cuya
// lectura de conciliación falla.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Suscripcion, SuscripcionConEventos } from '@/contracts';
import { ErrorApi, ErrorRed } from '@/components/clienteApi';
import {
  REINTENTO_LECTURA_MS, crearAccionesSuscripcion, type ApiAcciones, type EstadoDecision,
} from '@/components/suscripcion/accionesSuscripcion';
import { crearMotorSuscripcion } from '@/components/suscripcion/motorSuscripcion';
import { esCodigoDeFecha, salidaDelError } from '@/components/suscripcion/textosSuscripcion';
import { suscripcionEjemploEnviada, suscripcionEjemploError, suscripcionEjemploMantenida, suscripcionEjemploTocaDecidir } from '@/fakes';

const ahora = () => new Date().toISOString();

/** Motor real sobre un servidor de mentira: `registro` es lo que responde y `caida` hace fallar el GET. */
async function montar(inicial: Suscripcion, api: Partial<ApiAcciones>) {
  const s = { registro: inicial, caida: false, lecturas: 0 };
  const motor = crearMotorSuscripcion('sus_1', {
    leer: () => {
      s.lecturas += 1;
      if (s.caida) return Promise.reject(new ErrorRed());
      return Promise.resolve({ suscripcion: s.registro, eventos: [], ahora: ahora() } satisfies SuscripcionConEventos);
    },
    procesar: () => Promise.resolve({}),
  }, () => undefined);
  const cambios: EstadoDecision[] = [];
  const completa: ApiAcciones = {
    decidir: vi.fn(() => Promise.reject(new ErrorApi('DECISION_YA_TOMADA', 'Ya tomaste una decisión.', 409))),
    procesar: vi.fn(() => Promise.reject(new ErrorApi('SIN_REINTENTOS', 'Ya no quedan intentos. Empieza de nuevo.', 409))),
    ...api,
  };
  const acciones = crearAccionesSuscripcion('sus_1', motor, completa, d => cambios.push(d));
  motor.iniciar();
  await vi.advanceTimersByTimeAsync(0);
  return { s, motor, acciones, cambios, api: completa };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-18T15:00:00.000Z'));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('la salida de la pantalla de error', () => {
  it('captura ilegible: subir otra; sin reintentos: empezar de nuevo; el resto: intentar de nuevo', () => {
    expect(salidaDelError('CAPTURA_ILEGIBLE')).toBe('subir_captura');
    expect(salidaDelError('SIN_REINTENTOS')).toBe('empezar_de_nuevo');
    expect(salidaDelError('TIEMPO_AGOTADO')).toBe('reintentar');
    expect(salidaDelError('ERROR_INTERNO')).toBe('reintentar');
  });
});

describe('agotar los reintentos', () => {
  it('desde la pantalla de error: el código SIN_REINTENTOS queda publicado y ya no se ofrece reintentar', async () => {
    const { motor, acciones, api } = await montar(suscripcionEjemploError('TIEMPO_AGOTADO'), {});
    expect(motor.estado().error).toBeNull(); // el error visible es el del registro
    expect(salidaDelError(motor.estado().suscripcion!.error!.codigo)).toBe('reintentar');

    expect(await acciones.procesar()).toBeNull(); // «Intentar de nuevo»: el servidor lo rechaza
    expect(api.procesar).toHaveBeenCalledTimes(1);
    const error = motor.estado().error;
    expect(error).toEqual({ codigo: 'SIN_REINTENTOS', mensaje: 'Ya no quedan intentos. Empieza de nuevo.' });
    expect(salidaDelError(error!.codigo)).toBe('empezar_de_nuevo');
  });

  it('desde la pantalla de fecha: el rechazo saca a la persona de la fecha y la lleva a «Empezar de nuevo»', async () => {
    const { motor, acciones, api } = await montar(suscripcionEjemploError('FALTA_FECHA_COBRO'), {});
    expect(esCodigoDeFecha(motor.estado().suscripcion!.error!.codigo)).toBe(true);

    expect(await acciones.procesar('2026-12-25')).toBeNull();
    expect(api.procesar).toHaveBeenCalledWith('sus_1', '2026-12-25');
    const error = motor.estado().error!;
    expect(error.codigo).toBe('SIN_REINTENTOS');
    expect(esCodigoDeFecha(error.codigo)).toBe(false);
    expect(salidaDelError(error.codigo)).toBe('empezar_de_nuevo');
  });

  it('otros rechazos de la fecha siguen devolviendo su texto y no cambian de pantalla', async () => {
    const { motor, acciones } = await montar(suscripcionEjemploError('FALTA_FECHA_COBRO'), {
      procesar: () => Promise.reject(new ErrorApi('COBRO_YA_PASO', 'Ese cobro ya pasó.', 422)),
    });
    expect(await acciones.procesar('2026-12-01')).toBe('Ese cobro ya pasó.');
    expect(motor.estado().error).toBeNull();
  });
});

describe('409 DECISION_YA_TOMADA con la lectura de conciliación caída', () => {
  const aMedias = () => suscripcionEjemploTocaDecidir({ decision: { ...suscripcionEjemploEnviada().decision!, correo: null } });

  it('conserva el conflicto con las opciones bloqueadas, reintenta la lectura y al recuperarse solo ofrece terminar el envío', async () => {
    const { s, motor, acciones, cambios } = await montar(suscripcionEjemploTocaDecidir(), {});
    s.caida = true;
    s.registro = aMedias(); // otra pestaña dejó un «Cancelar» a medias
    const lecturasAntes = s.lecturas;

    const accion = acciones.decidir('mantener');
    await vi.advanceTimersByTimeAsync(0);
    // El GET falló: nada de volver a «inactivo» con el registro viejo.
    expect(cambios.at(-1)).toEqual({ fase: 'comprobando', opcion: 'mantener' });
    expect(motor.estado().suscripcion?.decision).toBeNull();
    expect(s.lecturas).toBe(lecturasAntes + 1);

    await vi.advanceTimersByTimeAsync(REINTENTO_LECTURA_MS);
    expect(s.lecturas).toBe(lecturasAntes + 2);
    expect(cambios.at(-1)).toEqual({ fase: 'comprobando', opcion: 'mantener' });
    expect(cambios.some(c => c.fase === 'inactivo')).toBe(false);

    s.caida = false; // vuelve la conexión
    await vi.advanceTimersByTimeAsync(REINTENTO_LECTURA_MS);
    await accion;
    expect(motor.estado().suscripcion?.decision?.opcion).toBe('cancelar');
    expect(cambios.at(-1)).toEqual({
      fase: 'fallo', opcion: 'cancelar', codigo: 'DECISION_YA_TOMADA', mensaje: 'Estamos terminando de enviar tu solicitud.',
    });
  });

  it('si al recuperarse la decisión ya está completa, muestra ese registro y vuelve a inactivo', async () => {
    const { s, motor, acciones, cambios } = await montar(suscripcionEjemploTocaDecidir(), {});
    s.caida = true;
    s.registro = suscripcionEjemploMantenida();
    const accion = acciones.decidir('cancelar');
    await vi.advanceTimersByTimeAsync(0);
    expect(cambios.at(-1)?.fase).toBe('comprobando');
    s.caida = false;
    await vi.advanceTimersByTimeAsync(REINTENTO_LECTURA_MS);
    await accion;
    expect(motor.estado().suscripcion?.estado).toBe('mantenida');
    expect(cambios.at(-1)).toEqual({ fase: 'inactivo' });
  });

  it('mientras comprueba no admite otro toque, y al desmontar deja de reintentar', async () => {
    const { s, motor, acciones, api } = await montar(suscripcionEjemploTocaDecidir(), {});
    s.caida = true;
    const accion = acciones.decidir('cancelar');
    await vi.advanceTimersByTimeAsync(0);
    await acciones.decidir('mantener');
    expect(api.decidir).toHaveBeenCalledTimes(1);

    acciones.detener();
    motor.detener();
    await accion;
    const lecturas = s.lecturas;
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(REINTENTO_LECTURA_MS * 5);
    expect(s.lecturas).toBe(lecturas);
  });
});
