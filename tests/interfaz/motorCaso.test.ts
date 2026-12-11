import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Caso, CasoConEventos, EventoCaso, EventoNuevo } from '@/contracts';
import { ErrorRed } from '@/components/clienteApi';
import {
  ENTRE_EVENTOS_MS, LIMITE_CORRIDA_MS, PAUSA_FINAL_MS, TIEMPO_PETICION_MS,
  crearMotorCaso, type ApiCaso, type EstadoMotor,
} from '@/components/motorCaso';
import { casoEjemplo, casoEjemploEnviado } from '@/fakes';

const INICIO = new Date('2026-12-12T15:00:00.000Z');
const iso = (desfaseMs = 0) => new Date(Date.now() + desfaseMs).toISOString();

type Modo = 'ok' | 'falla' | 'colgada';

/** Servidor simulado: guarda un caso y sus eventos, y puede fallar o no responder. */
function servidor(inicial: Caso) {
  const s = {
    caso: inicial,
    eventos: [] as EventoCaso[],
    modo: 'ok' as Modo,
    lecturas: 0,
    procesar: 0,
    agregar(runId: string, ...nuevos: EventoNuevo[]) {
      for (const e of nuevos) s.eventos.push({ ...e, seq: s.eventos.filter(x => x.runId === runId).length + 1, ts: iso(), runId } as EventoCaso);
    },
  };
  const api: ApiCaso = {
    leerCaso(_id, desde) {
      s.lecturas += 1;
      if (s.modo === 'falla') return Promise.reject(new ErrorRed());
      if (s.modo === 'colgada') return new Promise<CasoConEventos>(() => undefined);
      // Transición perezosa, como en el repositorio.
      if (s.caso.estado === 'enviado' && s.caso.seguimiento && Date.parse(s.caso.seguimiento.programadoPara) <= Date.now()) {
        s.caso = { ...s.caso, estado: 'toca_seguimiento' };
      }
      return Promise.resolve({
        caso: s.caso,
        eventos: s.eventos.filter(e => e.runId === s.caso.runId && e.seq > desde),
        ahora: iso(),
      });
    },
    procesarCaso() {
      s.procesar += 1;
      if (s.modo !== 'ok') return Promise.reject(new ErrorRed());
      s.caso = { ...s.caso, estado: 'procesando', runId: 'run_a' };
      s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
      return Promise.resolve({ runId: 'run_a' });
    },
  };
  return { s, api };
}

function arrancar(inicial: Caso, antes?: (s: ReturnType<typeof servidor>['s']) => void) {
  const { s, api } = servidor(inicial);
  antes?.(s); // deja listo el servidor antes de la primera lectura
  const cambios: EstadoMotor[] = [];
  const motor = crearMotorCaso('caso_1', api, e => cambios.push(e));
  motor.iniciar();
  return { s, motor, cambios };
}

const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const enProceso = (runId = 'run_a') => casoEjemplo({
  estado: 'procesando', runId, hechos: null, derecho: null, canal: null, carta: null, escalamiento: null, normas: [],
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(INICIO);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('motorCaso — la corrida', () => {
  // QA en producción: un vuelo con preguntas pendientes pedía `procesar` y el servidor respondía 422.
  it('un vuelo en recibido con preguntas pendientes no pide procesar: primero se pregunta', async () => {
    const vuelo = casoEjemplo({ estado: 'recibido', runId: null, corridas: 0, tipo: 'vuelo', respuestas: {}, vuelo: null,
      relatoEscrito: 'Mi vuelo AD 214 de Ciudad de México a Guadalajara se retrasó más de 4 horas.' });
    const { s, motor } = arrancar(vuelo);
    await avanzar(3_000);
    expect(s.procesar).toBe(0);
    expect(motor.estado().error).toBeNull();
  });

  it('un vuelo en recibido con todo respondido sí pide procesar', async () => {
    const vuelo = casoEjemplo({ estado: 'recibido', runId: null, corridas: 0, tipo: 'vuelo', vuelo: null,
      relatoEscrito: 'Mi vuelo AD 214 de Ciudad de México a Guadalajara se retrasó más de 4 horas.',
      respuestas: { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' } });
    const { s } = arrancar(vuelo);
    await avanzar(3_000);
    expect(s.procesar).toBe(1);
  });

  it('en recibido llama una vez a procesar, muestra los eventos de a uno y hace la pausa final', async () => {
    const { s, motor } = arrancar(casoEjemplo({ estado: 'recibido', runId: null, corridas: 0 }));
    await avanzar(3_000);
    expect(s.procesar).toBe(1);
    expect(motor.estado().caso?.estado).toBe('procesando');
    expect(motor.estado().eventos.map(e => e.tipo)).toEqual(['caso.estado']);

    // Tres eventos llegan juntos con el cierre: se muestran con 250 ms de separación.
    s.agregar('run_a',
      { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' },
      { tipo: 'caso.estado', estado: 'listo_para_aprobar' },
      { tipo: 'caso.listo' },
    );
    s.caso = casoEjemplo({ runId: 'run_a' });
    await avanzar(1_000);
    expect(motor.estado().eventos).toHaveLength(2);
    expect(motor.estado().caso?.estado).toBe('procesando');
    await avanzar(2 * ENTRE_EVENTOS_MS);
    expect(motor.estado().eventos).toHaveLength(4);
    expect(motor.estado().caso?.estado).toBe('procesando'); // un segundo con todo en verde
    await avanzar(PAUSA_FINAL_MS + ENTRE_EVENTOS_MS);
    expect(motor.estado().caso?.estado).toBe('listo_para_aprobar');

    // Ya no sondea ni vence.
    const lecturas = s.lecturas;
    await avanzar(LIMITE_CORRIDA_MS * 2);
    expect(s.lecturas).toBe(lecturas);
    expect(motor.estado().error).toBeNull();
  });

  it('al recargar a mitad de la corrida muestra de una vez lo ya ocurrido', async () => {
    const { s, motor } = arrancar(enProceso(), x => x.agregar('run_a',
      { tipo: 'caso.estado', estado: 'procesando' },
      { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' },
      { tipo: 'agente.inicio', agente: 'escucha', texto: 'Entendiendo lo que contaste' },
    ));
    await avanzar(0);
    expect(motor.estado().eventos).toHaveLength(3);
    expect(s.procesar).toBe(0);
  });
});

describe('motorCaso — 110 s sin terminar (TIEMPO_AGOTADO)', () => {
  it('aparece aunque se pierda la conexión durante la corrida', async () => {
    const { s, motor } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(0);
    expect(motor.estado().caso?.estado).toBe('procesando');

    s.modo = 'falla';
    await avanzar(60_000);
    expect(motor.estado().estadoConexion).toBe('reconectando');
    expect(motor.estado().error).toBeNull();

    await avanzar(LIMITE_CORRIDA_MS - 60_000 + 100);
    expect(motor.estado().error).toEqual({ codigo: 'TIEMPO_AGOTADO', mensaje: 'Nos demoramos más de la cuenta. Inténtalo de nuevo.' });

    // Deja de reintentar: la pantalla de error ofrece «Intentar de nuevo».
    const lecturas = s.lecturas;
    await avanzar(60_000);
    expect(s.lecturas).toBe(lecturas);
  });

  it('aparece aunque una lectura quede colgada', async () => {
    const { s, motor } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(0);

    s.modo = 'colgada';
    await avanzar(SEGUNDOS(20));
    // La petición colgada se corta y se reintenta: no bloquea las siguientes.
    expect(motor.estado().estadoConexion).toBe('reconectando');
    expect(s.lecturas).toBeGreaterThan(2);
    expect(motor.estado().error).toBeNull();

    await avanzar(LIMITE_CORRIDA_MS - SEGUNDOS(20) + 100);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
  });

  it('cuenta desde el inicio de la corrida, no desde que se abrió la página', async () => {
    const { s, motor } = arrancar(enProceso(), x => {
      x.eventos.push({ tipo: 'caso.estado', estado: 'procesando', seq: 1, ts: iso(-100_000), runId: 'run_a' });
    });
    await avanzar(0);
    s.modo = 'falla';
    await avanzar(9_000);
    expect(motor.estado().error).toBeNull();
    await avanzar(1_100);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
  });

  it('usa la hora del servidor aunque el reloj del navegador esté desfasado', async () => {
    // El servidor va 5 minutos adelantado; según él, la corrida empezó hace 100 s.
    const adelanto = 5 * 60_000;
    const caso = enProceso();
    const eventos: EventoCaso[] = [{ tipo: 'caso.estado', estado: 'procesando', seq: 1, ts: iso(adelanto - 100_000), runId: 'run_a' }];
    let falla = false;
    const motor = crearMotorCaso('caso_2', {
      leerCaso: (_id, desde) => (falla
        ? Promise.reject(new ErrorRed())
        : Promise.resolve({ caso, eventos: eventos.filter(e => e.seq > desde), ahora: iso(adelanto) })),
      procesarCaso: () => Promise.resolve({}),
    }, () => undefined);
    motor.iniciar();
    await avanzar(0);
    falla = true;
    await avanzar(9_000);
    expect(motor.estado().error).toBeNull();
    await avanzar(1_100);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
    motor.detener();
  });

  it('se cancela cuando la corrida termina a tiempo', async () => {
    const { s, motor } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(20_000);
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'listo_para_aprobar' }, { tipo: 'caso.listo' });
    s.caso = casoEjemplo({ runId: 'run_a' });
    await avanzar(5_000);
    expect(motor.estado().caso?.estado).toBe('listo_para_aprobar');
    await avanzar(LIMITE_CORRIDA_MS * 2);
    expect(motor.estado().error).toBeNull();
  });

  it('se rearma con el inicio de la corrida nueva cuando cambia el runId', async () => {
    const { s, motor } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(60_000);

    s.caso = enProceso('run_b');
    s.agregar('run_b', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(2_000);
    s.modo = 'falla';

    // A los 115 s de la primera corrida no vence: la nueva lleva menos de un minuto.
    await avanzar(53_000);
    expect(motor.estado().error).toBeNull();
    await avanzar(LIMITE_CORRIDA_MS - 55_000 + 100);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
  });

  it('se cancela al desmontar', async () => {
    const { s, motor, cambios } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(0);
    s.modo = 'falla';
    await avanzar(5_000);
    motor.detener();
    const avisos = cambios.length;
    const lecturas = s.lecturas;
    await avanzar(LIMITE_CORRIDA_MS * 2);
    expect(cambios).toHaveLength(avisos);
    expect(s.lecturas).toBe(lecturas);
    expect(motor.estado().error).toBeNull();
  });

  it('tras «Intentar de nuevo» vuelve a sondear y el plazo cuenta otra vez', async () => {
    const { s, motor } = arrancar(enProceso());
    s.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' });
    await avanzar(0);
    s.modo = 'colgada';
    await avanzar(LIMITE_CORRIDA_MS + 100);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');

    s.modo = 'ok';
    motor.reanudar();
    expect(motor.estado().error).toBeNull();
    await avanzar(3_000);
    expect(motor.estado().estadoConexion).toBe('conectado');
    expect(motor.estado().error).toBeNull();
    await avanzar(LIMITE_CORRIDA_MS);
    expect(motor.estado().error?.codigo).toBe('TIEMPO_AGOTADO');
  });
});

describe('motorCaso — lectura del recordatorio en enviado', () => {
  const enviado = (faltanMs: number) => {
    const base = casoEjemploEnviado();
    return casoEjemploEnviado({ seguimiento: { ...base.seguimiento!, programadoPara: iso(faltanMs) } });
  };

  it('llegada la fecha, pasa sola a toca_seguimiento', async () => {
    const { s, motor } = arrancar(enviado(30_000));
    await avanzar(0);
    expect(motor.estado().caso?.estado).toBe('enviado');
    expect(s.lecturas).toBe(1);
    await avanzar(29_000);
    expect(s.lecturas).toBe(1); // sin sondeo antes de la fecha
    await avanzar(2_000);
    expect(motor.estado().caso?.estado).toBe('toca_seguimiento');
  });

  it('si la lectura programada falla, sigue intentando y pasa a seguimiento al volver la conexión', async () => {
    const { s, motor } = arrancar(enviado(30_000));
    await avanzar(0);

    s.modo = 'falla';
    await avanzar(31_000);
    expect(s.lecturas).toBe(2);
    expect(motor.estado().caso?.estado).toBe('enviado');
    expect(motor.estado().estadoConexion).toBe('reconectando');

    await avanzar(20_000);
    expect(s.lecturas).toBeGreaterThan(5); // no se rindió
    expect(motor.estado().caso?.estado).toBe('enviado');

    s.modo = 'ok';
    await avanzar(2_500);
    expect(motor.estado().caso?.estado).toBe('toca_seguimiento');
    expect(motor.estado().estadoConexion).toBe('conectado');

    // Con el cambio de estado deja de leer.
    const lecturas = s.lecturas;
    await avanzar(60_000);
    expect(s.lecturas).toBe(lecturas);
  });

  it('si la lectura programada queda colgada, se corta y se repite', async () => {
    const { s, motor } = arrancar(enviado(30_000));
    await avanzar(0);
    s.modo = 'colgada';
    await avanzar(31_000 + TIEMPO_PETICION_MS);
    expect(motor.estado().caso?.estado).toBe('enviado');
    s.modo = 'ok';
    await avanzar(2_500);
    expect(motor.estado().caso?.estado).toBe('toca_seguimiento');
  });

  it('deja de reintentar al desmontar', async () => {
    const { s, motor } = arrancar(enviado(30_000));
    await avanzar(0);
    s.modo = 'falla';
    await avanzar(35_000);
    motor.detener();
    const lecturas = s.lecturas;
    await avanzar(60_000);
    expect(s.lecturas).toBe(lecturas);
  });

  it('deja de reintentar si el caso cambia de estado por otra vía', async () => {
    const { s, motor } = arrancar(enviado(30_000));
    await avanzar(0);
    s.modo = 'falla';
    await avanzar(35_000);
    motor.aplicar({ ...s.caso, estado: 'resuelto' });
    const lecturas = s.lecturas;
    await avanzar(60_000);
    expect(s.lecturas).toBe(lecturas);
    expect(motor.estado().caso?.estado).toBe('resuelto');
  });

  it('si faltan más de 10 minutos no programa nada; al recuperar el foco, lee', async () => {
    const { s, motor } = arrancar(enviado(60 * 60_000));
    await avanzar(0);
    await avanzar(20 * 60_000);
    expect(s.lecturas).toBe(1);
    motor.alVolver();
    await avanzar(0);
    expect(s.lecturas).toBe(2);
  });
});

function SEGUNDOS(n: number): number {
  return n * 1_000;
}

describe('motorCaso — ritmo de la etapa «Escribir»', () => {
  const pasoDe = (agente: 'redactor' | 'revisor', texto: string): EventoNuevo =>
    ({ tipo: 'agente.paso', agente, texto, herramienta: null, enlace: null });

  it('deja cada paso a la vista y la aprobación llega como mucho 2 s después que antes', async () => {
    const { s, motor } = arrancar(enProceso(), x => x.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' }));
    await avanzar(0);
    expect(motor.estado().eventos).toHaveLength(1);

    // Redactor y Revisor terminan entre dos lecturas: todo llega junto con el cierre.
    const tanda: EventoNuevo[] = [
      { tipo: 'agente.inicio', agente: 'redactor', texto: 'Escribiendo tu carta' },
      pasoDe('redactor', 'Ordenando los hechos…'),
      { tipo: 'agente.resultado', agente: 'redactor', texto: 'Carta escrita', datos: [] },
      { tipo: 'agente.inicio', agente: 'revisor', texto: 'Revisando la carta' },
      pasoDe('revisor', 'Comparando monto, fecha y citas…'),
      pasoDe('revisor', 'Revisando el tono…'),
      { tipo: 'agente.resultado', agente: 'revisor', texto: 'Carta aprobada', datos: [] },
      { tipo: 'caso.listo' },
    ];
    s.agregar('run_a', ...tanda);
    s.caso = casoEjemplo({ runId: 'run_a' });
    await avanzar(1_000); // la lectura trae la tanda y muestra el primer evento
    const llegada = Date.now();
    expect(motor.estado().eventos).toHaveLength(2);

    // El paso del Redactor aparece a los 250 ms. Tres pasos a 1,2 s atrasarían 2,85 s: el margen
    // de 2 s se reparte y cada uno queda 916 ms como lo último del tablero (antes, 250 ms).
    await avanzar(ENTRE_EVENTOS_MS);
    expect(motor.estado().eventos).toHaveLength(3);
    await avanzar(900);
    expect(motor.estado().eventos).toHaveLength(3);
    await avanzar(50);
    expect(motor.estado().eventos).toHaveLength(4);

    // Con el ritmo de antes: 8 eventos cada 250 ms y 1 s de pausa.
    const antes = tanda.length * ENTRE_EVENTOS_MS + PAUSA_FINAL_MS;
    await avanzar(llegada + antes - Date.now());
    expect(motor.estado().caso?.estado).toBe('procesando');
    await avanzar(2_000);
    expect(motor.estado().eventos).toHaveLength(1 + tanda.length);
    expect(motor.estado().caso?.estado).toBe('listo_para_aprobar');
  });

  it('los pasos de las otras etapas siguen cada 250 ms', async () => {
    const { s, motor } = arrancar(enProceso(), x => x.agregar('run_a', { tipo: 'caso.estado', estado: 'procesando' }));
    await avanzar(0);
    s.agregar('run_a',
      { tipo: 'agente.inicio', agente: 'detective', texto: 'Buscando el canal' },
      { tipo: 'agente.paso', agente: 'detective', texto: 'Abriendo el directorio…', herramienta: null, enlace: null },
      { tipo: 'agente.paso', agente: 'detective', texto: 'Comparando correos…', herramienta: null, enlace: null },
    );
    await avanzar(1_000);
    await avanzar(2 * ENTRE_EVENTOS_MS);
    expect(motor.estado().eventos).toHaveLength(4);
  });
});
