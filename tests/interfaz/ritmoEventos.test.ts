import { describe, expect, it } from 'vitest';
import type { EventoCaso } from '@/contracts';
import {
  ENTRE_EVENTOS_MS, MARGEN_RITMO_MS, PASO_VISIBLE_MS,
  esPasoLento, esperaTras, instanteBase, type EventoEnCola,
} from '@/components/ritmoEventos';

const base = { ts: '2026-12-10T12:00:00.000Z', runId: 'run_a' };
let seq = 0;
const paso = (agente: 'redactor' | 'revisor' | 'detective'): EventoCaso =>
  ({ ...base, seq: ++seq, tipo: 'agente.paso', agente, texto: 'Revisando el tono…', herramienta: null, enlace: null });
const resultado = (agente: 'redactor' | 'revisor'): EventoCaso =>
  ({ ...base, seq: ++seq, tipo: 'agente.resultado', agente, texto: 'Listo', datos: [] });
const listo = (): EventoCaso => ({ ...base, seq: ++seq, tipo: 'caso.listo' });

/** Muestra una tanda que llegó junta en t = 0 y devuelve cuándo aparece cada evento y cuándo termina. */
function reproducir(eventos: EventoCaso[]) {
  let anterior: number | null = null;
  const cola: EventoEnCola[] = eventos.map(evento => {
    anterior = instanteBase(0, anterior);
    return { evento, base: anterior };
  });
  const apariciones: number[] = [];
  let ahora = 0;
  for (let actual = cola.shift(); actual; actual = cola.shift()) {
    apariciones.push(ahora);
    ahora += esperaTras(actual, ahora, cola);
  }
  return { apariciones, fin: ahora };
}

describe('ritmoEventos', () => {
  it('solo los pasos del Redactor y del Revisor se quedan más tiempo', () => {
    expect(esPasoLento(paso('redactor'))).toBe(true);
    expect(esPasoLento(paso('revisor'))).toBe(true);
    expect(esPasoLento(paso('detective'))).toBe(false);
    expect(esPasoLento(resultado('revisor'))).toBe(false);
  });

  it('el instante base separa 250 ms lo que llega junto y no atrasa lo que llega después', () => {
    expect(instanteBase(1_000, null)).toBe(1_000);
    expect(instanteBase(1_000, 1_000)).toBe(1_000 + ENTRE_EVENTOS_MS);
    expect(instanteBase(5_000, 1_000)).toBe(5_000);
  });

  it('un paso con margen de sobra se queda 1,2 s; lo demás, 250 ms', () => {
    const p = { evento: paso('redactor'), base: 0 };
    expect(esperaTras(p, 0, [])).toBe(PASO_VISIBLE_MS);
    expect(esperaTras({ evento: resultado('redactor'), base: 0 }, 0, [])).toBe(ENTRE_EVENTOS_MS);
    expect(esperaTras({ evento: paso('detective'), base: 0 }, 0, [])).toBe(ENTRE_EVENTOS_MS);
  });

  it('dos pasos que llegan juntos se ven 1,2 s cada uno', () => {
    const { apariciones } = reproducir([paso('redactor'), paso('redactor'), resultado('redactor')]);
    expect(apariciones).toEqual([0, PASO_VISIBLE_MS, 2 * PASO_VISIBLE_MS]);
  });

  it('con muchos pasos reparte el margen: todos se ven más de 250 ms y el final se atrasa 2 s como máximo', () => {
    const tanda = [
      paso('redactor'), paso('redactor'), paso('redactor'), resultado('redactor'),
      paso('revisor'), paso('revisor'), paso('revisor'), resultado('revisor'), listo(),
    ];
    const { apariciones, fin } = reproducir(tanda);
    const antes = tanda.length * ENTRE_EVENTOS_MS;
    expect(fin - antes).toBeLessThanOrEqual(MARGEN_RITMO_MS);
    expect(fin - antes).toBeGreaterThan(MARGEN_RITMO_MS - 10);
    // Los seis pasos reciben lo mismo (2 s entre 6), no 1,2 s los primeros y 250 ms los últimos.
    const visibles = [0, 1, 2, 4, 5, 6].map(i => (apariciones[i + 1] ?? fin) - (apariciones[i] ?? 0));
    for (const v of visibles) {
      expect(v).toBeGreaterThanOrEqual(ENTRE_EVENTOS_MS + 330);
      expect(v).toBeLessThanOrEqual(ENTRE_EVENTOS_MS + 340);
    }
  });

  it('sin margen (el tablero ya va 2 s atrasado) vuelve a los 250 ms', () => {
    expect(esperaTras({ evento: paso('revisor'), base: 0 }, MARGEN_RITMO_MS, [])).toBe(ENTRE_EVENTOS_MS);
    expect(esperaTras({ evento: paso('revisor'), base: 0 }, MARGEN_RITMO_MS + 500, [])).toBe(ENTRE_EVENTOS_MS);
  });
});
