import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Suscripcion } from '@/contracts';
import { ErrorApi } from '@/components/clienteApi';
import {
  ESPERA_ENVIO_EN_CURSO_MS, crearAccionesSuscripcion, type ApiAcciones, type EstadoDecision,
} from '@/components/suscripcion/accionesSuscripcion';
import type { MotorSuscripcion } from '@/components/suscripcion/motorSuscripcion';
import type { SuscripcionVista } from '@/components/suscripcion/vistaSuscripcion';
import { suscripcionEjemploEnviada, suscripcionEjemploTocaDecidir } from '@/fakes';

function motorFalso(inicial: SuscripcionVista = suscripcionEjemploTocaDecidir()) {
  let suscripcion = inicial;
  const m = {
    leer: vi.fn(() => Promise.resolve()),
    aplicar: vi.fn((s: SuscripcionVista) => { suscripcion = s; }),
    reanudar: vi.fn(),
    marcarNoExiste: vi.fn(),
    estado: () => ({ suscripcion, eventos: [], conexion: 'conectado' as const, ahora: null, error: null }),
    iniciar: vi.fn(), detener: vi.fn(), ponerError: vi.fn(), alVolver: vi.fn(),
    poner(s: SuscripcionVista) { suscripcion = s; },
  };
  return m satisfies MotorSuscripcion;
}

/** Promesa que se resuelve o rechaza a mano, para decidir el orden de las respuestas. */
function pendiente<T>() {
  let resolver!: (v: T) => void;
  let rechazar!: (e: unknown) => void;
  const promesa = new Promise<T>((r, x) => { resolver = r; rechazar = x; });
  return { promesa, resolver, rechazar };
}

function armar(api: Partial<ApiAcciones>, motor = motorFalso()) {
  const cambios: EstadoDecision[] = [];
  const completa: ApiAcciones = {
    decidir: vi.fn(() => Promise.resolve({ suscripcion: suscripcionEjemploEnviada() })),
    procesar: vi.fn(() => Promise.resolve({})),
    ...api,
  };
  const acciones = crearAccionesSuscripcion('sus_1', motor, completa, d => cambios.push(d));
  return { acciones, motor, cambios, api: completa };
}

const enCurso = () => new ErrorApi('ENVIO_EN_CURSO', 'Ya hay un envío en curso.', 409);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('accionesSuscripcion — decidir', () => {
  it('doble toque: un solo POST, y el registro que responde pasa al motor', async () => {
    const { acciones, motor, cambios, api } = armar({});
    const primero = acciones.decidir('cancelar');
    const segundo = acciones.decidir('cancelar');
    await Promise.all([primero, segundo]);
    expect(api.decidir).toHaveBeenCalledTimes(1);
    expect(motor.aplicar).toHaveBeenCalledTimes(1);
    expect(cambios).toEqual([{ fase: 'enviando', opcion: 'cancelar' }, { fase: 'inactivo' }]);
  });

  it('ENVIO_EN_CURSO: dice «Estamos en eso.», lee el registro a los 2 s y vuelve a inactivo', async () => {
    const { acciones, motor, cambios } = armar({ decidir: () => Promise.reject(enCurso()) });
    const accion = acciones.decidir('cancelar');
    await vi.advanceTimersByTimeAsync(0);
    expect(cambios.at(-1)).toEqual({ fase: 'fallo', opcion: 'cancelar', codigo: 'ENVIO_EN_CURSO', mensaje: 'Estamos en eso.' });
    expect(motor.leer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(ESPERA_ENVIO_EN_CURSO_MS);
    await accion;
    expect(motor.leer).toHaveBeenCalledTimes(1);
    expect(cambios.at(-1)).toEqual({ fase: 'inactivo' });
  });

  it('desmontar durante la espera de ENVIO_EN_CURSO: no queda temporizador ni se lee el registro', async () => {
    const { acciones, motor, cambios } = armar({ decidir: () => Promise.reject(enCurso()) });
    const accion = acciones.decidir('cancelar');
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    const publicados = cambios.length;

    acciones.detener();
    expect(vi.getTimerCount()).toBe(0);
    await accion; // la espera se corta en el acto, sin avanzar el reloj
    await vi.advanceTimersByTimeAsync(ESPERA_ENVIO_EN_CURSO_MS * 2);
    expect(motor.leer).not.toHaveBeenCalled();
    expect(cambios.length).toBe(publicados);
  });

  it('desmontar durante el POST: la respuesta que llega después no toca el motor ni publica', async () => {
    const post = pendiente<{ suscripcion: Suscripcion }>();
    const { acciones, motor, cambios } = armar({ decidir: () => post.promesa });
    const accion = acciones.decidir('cancelar');
    expect(cambios).toEqual([{ fase: 'enviando', opcion: 'cancelar' }]);

    acciones.detener();
    post.resolver({ suscripcion: suscripcionEjemploEnviada() });
    await accion;
    expect(motor.aplicar).not.toHaveBeenCalled();
    expect(cambios).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('desmontar durante el POST que falla: tampoco publica el fallo ni arma la espera', async () => {
    const post = pendiente<{ suscripcion: Suscripcion }>();
    const { acciones, motor, cambios } = armar({ decidir: () => post.promesa });
    const accion = acciones.decidir('cancelar');
    acciones.detener();
    post.rechazar(enCurso());
    await accion;
    expect(cambios).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(motor.leer).not.toHaveBeenCalled();
  });

  it('DECISION_YA_TOMADA con un «Cancelar» a medias: solo queda terminar el envío', async () => {
    const motor = motorFalso();
    const aMedias = suscripcionEjemploTocaDecidir({ decision: { ...suscripcionEjemploEnviada().decision!, correo: null } });
    motor.leer.mockImplementation(() => { motor.poner(aMedias); return Promise.resolve(); });
    const { acciones, cambios } = armar({ decidir: () => Promise.reject(new ErrorApi('DECISION_YA_TOMADA', 'Ya decidiste.', 409)) }, motor);
    await acciones.decidir('mantener');
    expect(cambios.at(-1)).toEqual({
      fase: 'fallo', opcion: 'cancelar', codigo: 'DECISION_YA_TOMADA', mensaje: 'Estamos terminando de enviar tu solicitud.',
    });
  });

  it('CORREO_FALLO deja repetir la misma opción', async () => {
    const { acciones, cambios } = armar({ decidir: () => Promise.reject(new ErrorApi('CORREO_FALLO', 'x', 502)) });
    await acciones.decidir('cancelar');
    expect(cambios.at(-1)).toEqual({
      fase: 'fallo', opcion: 'cancelar', codigo: 'CORREO_FALLO', mensaje: 'No pudimos completar el paso. Inténtalo de nuevo.',
    });
  });
});

describe('accionesSuscripcion — procesar', () => {
  it('aceptado: el motor reanuda el sondeo', async () => {
    const { acciones, motor, api } = armar({});
    expect(await acciones.procesar('2026-12-19')).toBeNull();
    expect(api.procesar).toHaveBeenCalledWith('sus_1', '2026-12-19');
    expect(motor.reanudar).toHaveBeenCalledTimes(1);
  });

  it('desmontar durante el POST: no llama a reanudar después de detener', async () => {
    const post = pendiente<unknown>();
    const { acciones, motor } = armar({ procesar: () => post.promesa });
    const accion = acciones.procesar();
    acciones.detener();
    post.resolver({});
    expect(await accion).toBeNull();
    expect(motor.reanudar).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rechazado: devuelve el texto del error para la pantalla', async () => {
    const { acciones, motor } = armar({ procesar: () => Promise.reject(new ErrorApi('COBRO_YA_PASO', 'Ese cobro ya pasó.', 422)) });
    expect(await acciones.procesar('2026-12-01')).toBe('Ese cobro ya pasó.');
    expect(motor.reanudar).not.toHaveBeenCalled();
  });
});
