import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoCaso, EventoNuevo, Suscripcion, SuscripcionConEventos } from '@/contracts';
import { ErrorApi, ErrorRed } from '@/components/clienteApi';
import {
  LIMITE_CORRIDA_SUSCRIPCION_MS, crearMotorSuscripcion, type ApiSuscripcion, type EstadoMotorSuscripcion,
} from '@/components/suscripcion/motorSuscripcion';
import { eventosSuscripcionEjemplo, suscripcionEjemplo } from '@/fakes';

const INICIO = new Date('2026-12-12T15:00:00.000Z');
/** El servidor va 3 horas por delante del navegador: nada debe depender del reloj local. */
const DESFASE = 3 * 3_600_000;
const ahoraServidor = () => new Date(Date.now() + DESFASE).toISOString();

const recibida = (): Suscripcion => suscripcionEjemplo({
  estado: 'recibido', runId: null, corridas: 0, lectura: null, datos: null, canal: null, solicitud: null, aviso: null,
});

function servidor(inicial: Suscripcion) {
  const s = {
    registro: inicial,
    eventos: [] as EventoCaso[],
    caida: false,
    lecturas: 0,
    procesar: 0,
    agregar(...nuevos: EventoNuevo[]) {
      for (const e of nuevos) s.eventos.push({ ...e, seq: s.eventos.length + 1, ts: ahoraServidor(), runId: 'run_s' } as EventoCaso);
    },
  };
  const api: ApiSuscripcion = {
    leer(_id, desde) {
      s.lecturas += 1;
      if (s.caida) return Promise.reject(new ErrorRed());
      // Transición perezosa, como en el repositorio: con la hora del servidor.
      const r = s.registro;
      if (r.estado === 'vigilando' && r.aviso && Date.parse(r.aviso.instante) <= Date.parse(ahoraServidor())) {
        s.registro = { ...r, estado: 'toca_decidir' };
      }
      const respuesta: SuscripcionConEventos = {
        suscripcion: s.registro,
        eventos: s.eventos.filter(e => e.runId === s.registro.runId && e.seq > desde),
        ahora: ahoraServidor(),
      };
      return Promise.resolve(respuesta);
    },
    procesar() {
      s.procesar += 1;
      s.registro = { ...s.registro, estado: 'procesando', runId: 'run_s', corridas: 1 };
      s.agregar({ tipo: 'caso.estado', estado: 'procesando' });
      return Promise.resolve({ runId: 'run_s' });
    },
  };
  return { s, api };
}

function arrancar(inicial: Suscripcion) {
  const { s, api } = servidor(inicial);
  const cambios: EstadoMotorSuscripcion[] = [];
  const motor = crearMotorSuscripcion('sus_1', api, e => cambios.push(e));
  motor.iniciar();
  return { s, motor, cambios };
}

/** Registro en `vigilando` cuyo aviso vence `segundos` después de la hora actual del servidor. */
const vigilandoEn = (segundos: number): Suscripcion => {
  const base = suscripcionEjemplo({ runId: 'run_s' });
  return { ...base, aviso: { ...base.aviso!, instante: new Date(Date.now() + DESFASE + segundos * 1000).toISOString() } };
};

const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(INICIO);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('motorSuscripcion — la corrida', () => {
  it('en recibido llama una vez a procesar, muestra los eventos de a uno y termina en vigilando', async () => {
    const { s, motor } = arrancar(recibida());
    await avanzar(0);
    expect(s.procesar).toBe(1);
    await avanzar(2_000);
    expect(s.procesar).toBe(1);
    expect(motor.estado().suscripcion?.estado).toBe('procesando');

    // El orquestador termina entre dos lecturas: todo llega junto con el cierre.
    s.agregar(...eventosSuscripcionEjemplo().slice(1));
    s.registro = { ...vigilandoEn(3_600), corridas: 1 };
    await avanzar(1_000);
    // Los eventos no aparecen de golpe y la pantalla del equipo sigue un momento.
    expect(motor.estado().eventos.length).toBeLessThan(s.eventos.length);
    expect(motor.estado().suscripcion?.estado).toBe('procesando');

    await avanzar(12_000);
    expect(motor.estado().eventos).toHaveLength(s.eventos.length);
    expect(motor.estado().suscripcion?.estado).toBe('vigilando');
    expect(motor.estado().ahora).not.toBeNull();
  });

  it('a los 110 s sin terminar avisa TIEMPO_AGOTADO y deja de leer', async () => {
    const { s, motor } = arrancar(recibida());
    await avanzar(LIMITE_CORRIDA_SUSCRIPCION_MS + 2_000);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
    const lecturas = s.lecturas;
    await avanzar(30_000);
    expect(s.lecturas).toBe(lecturas);
  });

  it('un registro que no existe se marca y no se vuelve a leer', async () => {
    const api: ApiSuscripcion = {
      leer: () => Promise.reject(new ErrorApi('SUSCRIPCION_NO_EXISTE', 'No encontramos esta suscripción.', 404)),
      procesar: () => Promise.resolve({}),
    };
    const motor = crearMotorSuscripcion('sus_x', api, () => undefined);
    motor.iniciar();
    await avanzar(10_000);
    expect(motor.estado().conexion).toBe('no_existe');
  });
});

describe('motorSuscripcion — vigilando', () => {
  it('pasa sola a «Tú decides» al llegar el instante, sin foco ni recarga y con el reloj local desviado', async () => {
    const { s, motor } = arrancar(vigilandoEn(60));
    await avanzar(0);
    expect(motor.estado().suscripcion?.estado).toBe('vigilando');
    expect(s.lecturas).toBe(1);

    await avanzar(60_000);
    expect(s.lecturas).toBe(1); // en vigilando no sondea: solo el despertar
    await avanzar(1_000);
    expect(motor.estado().suscripcion?.estado).toBe('toca_decidir');
    expect(s.lecturas).toBe(2);

    // Ya no vigila.
    await avanzar(3_600_000);
    expect(s.lecturas).toBe(2);
  });

  it('si la corrida termina con la página abierta, el despertar queda armado desde el cierre', async () => {
    const { s, motor } = arrancar(recibida());
    await avanzar(1_500);
    s.agregar(...eventosSuscripcionEjemplo().slice(1));
    const cierre = suscripcionEjemplo({ runId: 'run_s', corridas: 1 });
    // El aviso vence 5 s después del cierre: antes de que el tablero termine de mostrar los eventos.
    s.registro = { ...cierre, aviso: { ...cierre.aviso!, instante: new Date(Date.now() + DESFASE + 5_000).toISOString() } };
    await avanzar(20_000);
    expect(motor.estado().suscripcion?.estado).toBe('toca_decidir');
  });

  it('si la lectura del instante falla, insiste hasta obtener respuesta', async () => {
    const { s, motor } = arrancar(vigilandoEn(10));
    await avanzar(0);
    s.caida = true;
    await avanzar(11_000);
    expect(motor.estado().conexion).toBe('reconectando');
    expect(motor.estado().suscripcion?.estado).toBe('vigilando');
    s.caida = false;
    await avanzar(2_000);
    expect(motor.estado().suscripcion?.estado).toBe('toca_decidir');
    expect(motor.estado().conexion).toBe('conectado');
  });

  it('al recuperar el foco lee, y solo en vigilando', async () => {
    const { s, motor } = arrancar(vigilandoEn(3_600));
    await avanzar(0);
    motor.alVolver();
    await avanzar(0);
    expect(s.lecturas).toBe(2);

    motor.aplicar({ ...s.registro, estado: 'toca_decidir' });
    motor.alVolver();
    await avanzar(0);
    expect(s.lecturas).toBe(2);
  });

  it('`aplicar` con la decisión tomada apaga el despertar', async () => {
    const { s, motor } = arrancar(vigilandoEn(30));
    await avanzar(0);
    motor.aplicar({ ...s.registro, estado: 'toca_decidir' });
    await avanzar(120_000);
    expect(s.lecturas).toBe(1);
  });
});

describe('motorSuscripcion — correcciones de la revisión', () => {
  it('con el aviso a 60 s del cierre, lo lee a los 61 s: el tablero no suma su duración a la espera', async () => {
    const { s, motor } = arrancar({ ...suscripcionEjemplo({ runId: 'run_s' }), estado: 'procesando', aviso: null });
    await avanzar(0);
    // El servidor cierra la corrida: aviso a 60 s de su hora.
    const cierre = Date.now();
    s.registro = vigilandoEn(60);
    s.agregar(...eventosSuscripcionEjemplo().slice(1));
    // El tablero tarda varios segundos en mostrar los pasos; el registro llega a la pantalla después.
    await avanzar(30_000);
    expect(motor.estado().suscripcion?.estado).toBe('vigilando');
    await avanzar(cierre + 60_900 - Date.now());
    expect(motor.estado().suscripcion?.estado).toBe('vigilando');
    // Instante + 1 s de margen, más el segundo de sondeo que tardó en llegar el cierre.
    await avanzar(1_200);
    expect(motor.estado().suscripcion?.estado).toBe('toca_decidir');
    motor.detener();
  });

  it('un GET pedido antes de decidir no pisa la decisión ni rearma el aviso', async () => {
    const base = vigilandoEn(3_600);
    let soltar!: (r: SuscripcionConEventos) => void;
    let lecturas = 0;
    const motor = crearMotorSuscripcion('sus_1', {
      leer: () => {
        lecturas += 1;
        return lecturas === 1
          ? Promise.resolve({ suscripcion: base, eventos: [], ahora: ahoraServidor() })
          : new Promise(resolver => { soltar = resolver; });
      },
      procesar: () => Promise.resolve({}),
    }, () => undefined);
    motor.iniciar();
    await avanzar(0);

    const vieja = motor.leer(); // GET antiguo, en vuelo
    const mantenida: Suscripcion = {
      ...base, estado: 'mantenida',
      decision: { opcion: 'mantener', en: ahoraServidor(), para: null, asunto: null, correo: null },
    };
    motor.aplicar(mantenida); // POST exitoso
    soltar({ suscripcion: base, eventos: [], ahora: ahoraServidor() }); // respuesta del GET antiguo
    await vieja;
    await avanzar(0);

    expect(motor.estado().suscripcion?.estado).toBe('mantenida');
    expect(vi.getTimerCount()).toBe(0); // ni sondeo ni despertar
    await avanzar(2 * 3_600_000);
    expect(lecturas).toBe(2);
    expect(motor.estado().suscripcion?.estado).toBe('mantenida');
    motor.detener();
  });

  it('tras detener, reanudar y aplicar no arman nada', async () => {
    const { motor, cambios } = arrancar(vigilandoEn(3_600));
    await avanzar(0);
    motor.detener();
    expect(vi.getTimerCount()).toBe(0);
    const publicados = cambios.length;
    motor.reanudar();
    motor.aplicar(suscripcionEjemplo({ estado: 'procesando', runId: 'run_s' }));
    expect(vi.getTimerCount()).toBe(0);
    expect(cambios.length).toBe(publicados);
  });
});
