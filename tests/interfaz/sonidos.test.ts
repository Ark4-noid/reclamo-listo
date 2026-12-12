// Sonidos del caso (src/components/sonido/sonidos.ts): límite de frecuencia, silencio, gesto previo y
// tolerancia a navegadores sin Web Audio o sin almacenamiento.
import { describe, expect, it } from 'vitest';
import {
  CLAVE_SONIDO,
  ENTRE_PASOS_MS,
  NOTAS,
  crearSonidos,
  momentosNuevos,
  type Observacion,
  type Opciones,
} from '@/components/sonido/sonidos';
import { resultadosDe } from '@/components/sonido/useSonidosCaso';
import type { EventoCaso } from '@/contracts';

class AlmacenFalso implements Storage {
  private datos = new Map<string, string>();
  get length() { return this.datos.size; }
  clear() { this.datos.clear(); }
  getItem(k: string) { return this.datos.get(k) ?? null; }
  key(i: number) { return [...this.datos.keys()][i] ?? null; }
  removeItem(k: string) { this.datos.delete(k); }
  setItem(k: string, v: string) { this.datos.set(k, v); }
}

/** Lo mínimo de un AudioContext para programar notas; cuenta los osciladores que arrancan. */
function contextoFalso(state: AudioContextState = 'running') {
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const nodo = () => ({ connect() {} });
  const c = {
    state,
    currentTime: 0,
    destination: {},
    osciladores: 0,
    reanudaciones: 0,
    resume() {
      c.reanudaciones += 1;
      c.state = 'running';
      return Promise.resolve();
    },
    createBiquadFilter: () => ({ ...nodo(), type: '', frequency: param() }),
    createGain: () => ({ ...nodo(), gain: param() }),
    createOscillator: () => {
      c.osciladores += 1;
      return { ...nodo(), type: '', frequency: param(), start() {}, stop() {} };
    },
  };
  return c;
}

function armar(extra: Partial<Opciones> = {}) {
  let t = 0;
  const ctx = contextoFalso();
  const almacen = new AlmacenFalso();
  const s = crearSonidos({
    crearContexto: () => ctx as unknown as AudioContext,
    ahora: () => t,
    almacen: () => almacen,
    hayGesto: () => true,
    ...extra,
  });
  return { s, ctx, almacen, avanzar: (ms: number) => { t += ms; } };
}

describe('sonidos del caso', () => {
  it('cada sonido dura menos de 250 ms y va bajo', () => {
    for (const notas of Object.values(NOTAS)) {
      expect(Math.max(...notas.map(n => n.inicio + n.duracion))).toBeLessThan(0.25);
      for (const n of notas) expect(n.volumen).toBeLessThanOrEqual(0.08);
    }
  });

  it('«paso» suena como mucho una vez cada 600 ms aunque terminen varios agentes', () => {
    const { s, ctx, avanzar } = armar();
    expect(s.tocar('paso')).toBe(true);
    expect(s.tocar('paso')).toBe(false);
    avanzar(ENTRE_PASOS_MS - 1);
    expect(s.tocar('paso')).toBe(false);
    avanzar(1);
    expect(s.tocar('paso')).toBe(true);
    expect(ctx.osciladores).toBe(2);
  });

  it('el límite es solo de «paso»: la carta y el envío suenan siempre', () => {
    const { s } = armar();
    s.tocar('paso');
    expect(s.tocar('carta')).toBe(true);
    expect(s.tocar('enviado')).toBe(true);
  });

  it('silenciado no suena, y la preferencia queda guardada', () => {
    const { s, ctx, almacen } = armar();
    s.silenciar(true);
    expect(almacen.getItem(CLAVE_SONIDO)).toBe('apagado');
    expect(s.silenciado()).toBe(true);
    expect(s.tocar('enviado')).toBe(false);
    expect(ctx.osciladores).toBe(0);
    s.silenciar(false);
    expect(almacen.getItem(CLAVE_SONIDO)).toBeNull();
    expect(s.tocar('enviado')).toBe(true);
  });

  it('avisa a quien escucha cuando cambia el silencio', () => {
    const { s } = armar();
    let avisos = 0;
    const quitar = s.suscribir(() => { avisos += 1; });
    s.silenciar(true);
    quitar();
    s.silenciar(false);
    expect(avisos).toBe(1);
  });

  it('sin un gesto previo no suena ni crea el audio', () => {
    let creados = 0;
    const { s } = armar({ hayGesto: () => false, crearContexto: () => { creados += 1; return null; } });
    expect(s.tocar('carta')).toBe(false);
    s.preparar();
    expect(creados).toBe(0);
  });

  it('sin AudioContext (o si crearlo falla) no rompe nada', () => {
    expect(armar({ crearContexto: () => null }).s.tocar('enviado')).toBe(false);
    const { s } = armar({ crearContexto: () => { throw new Error('no permitido'); } });
    expect(() => s.tocar('paso')).not.toThrow();
    expect(s.tocar('carta')).toBe(false);
  });

  it('sin almacenamiento sigue sonando y silenciar no falla', () => {
    const { s } = armar({ almacen: () => null });
    expect(s.silenciado()).toBe(false);
    expect(() => s.silenciar(true)).not.toThrow();
    expect(s.tocar('carta')).toBe(true);
  });

  it('con el audio suspendido lo reanuda y toca al arrancar, pero no si arranca tarde', async () => {
    const ctx = contextoFalso('suspended');
    const s = crearSonidos({ crearContexto: () => ctx as unknown as AudioContext, ahora: () => 0, almacen: () => null, hayGesto: () => true });
    expect(s.tocar('carta')).toBe(true);
    await Promise.resolve();
    expect(ctx.reanudaciones).toBe(1);
    expect(ctx.osciladores).toBe(2);

    let t = 0;
    const lento = contextoFalso('suspended');
    lento.resume = () => { t += 1000; lento.state = 'running'; return Promise.resolve(); };
    const s2 = crearSonidos({ crearContexto: () => lento as unknown as AudioContext, ahora: () => t, almacen: () => null, hayGesto: () => true });
    s2.tocar('carta');
    await Promise.resolve();
    expect(lento.osciladores).toBe(0);
  });
});

describe('qué momento suena', () => {
  const obs = (vista: string, resultados = 0, enviado = false): Observacion => ({ vista, resultados, enviado });

  it('abrir un caso no suena: la primera observación solo fija la base', () => {
    expect(momentosNuevos(null, obs('equipo', 4))).toEqual([]);
    expect(momentosNuevos(null, obs('aprobacion', 6))).toEqual([]);
  });

  it('un agente entrega su resultado en el tablero', () => {
    expect(momentosNuevos(obs('equipo', 1), obs('equipo', 2))).toEqual(['paso']);
    expect(momentosNuevos(obs('equipo', 2), obs('equipo', 2))).toEqual([]);
  });

  it('la carta queda lista: suena solo la carta, aunque el último agente termine en el mismo cambio', () => {
    expect(momentosNuevos(obs('equipo', 5), obs('aprobacion', 6))).toEqual(['carta']);
    expect(momentosNuevos(obs('cargando'), obs('aprobacion', 6))).toEqual([]);
  });

  it('«Aprobar y enviar» confirmado', () => {
    expect(momentosNuevos(obs('aprobacion', 6), obs('aprobacion', 6, true))).toEqual(['enviado']);
    expect(momentosNuevos(obs('enviado', 6, true), obs('enviado', 6, true))).toEqual([]);
  });
});

describe('resultados de la corrida', () => {
  const ev = (tipo: string, runId: string) => ({ tipo, runId }) as unknown as EventoCaso;

  it('cuenta los «agente.resultado» de la corrida actual', () => {
    const eventos = [ev('agente.inicio', 'a'), ev('agente.resultado', 'a'), ev('agente.resultado', 'viejo'), ev('agente.resultado', 'a')];
    expect(resultadosDe(eventos, 'a')).toBe(2);
    expect(resultadosDe(eventos, null)).toBe(3);
  });
});
