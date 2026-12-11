import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MARGEN_DESPERTAR_MS, REINTENTOS_RAPIDOS, REINTENTO_LENTO_MS, REINTENTO_RAPIDO_MS, TRAMO_DESPERTAR_MS,
  crearDespertarAviso, esperaHasta, esperaTrasInstante,
} from '@/components/suscripcion/despertarAviso';

const HORA = 3_600_000;
const INSTANTE = '2026-12-18T15:00:00.000Z';

/**
 * Servidor simulado con su propio reloj, que avanza con los temporizadores pero parte de una hora
 * distinta a la del navegador. El registro pasa a `toca_decidir` cuando su reloj llega al instante.
 */
function escena(o: { faltaMs: number; desvioNavegadorMs?: number; pegadoEnVigilando?: boolean }) {
  const inicioServidor = Date.parse(INSTANTE) - o.faltaMs;
  // El navegador cree que es otra hora: no debe importar.
  vi.setSystemTime(new Date(inicioServidor + (o.desvioNavegadorMs ?? 0)));
  const inicioNavegador = Date.now();
  const ahoraServidor = () => inicioServidor + (Date.now() - inicioNavegador);

  const lecturas: number[] = []; // cuánto tiempo real había pasado en cada lectura
  let cambio: number | null = null;
  const leer = () => {
    lecturas.push(Date.now() - inicioNavegador);
    const ahora = ahoraServidor();
    if (ahora >= Date.parse(INSTANTE) && !o.pegadoEnVigilando) {
      cambio ??= Date.now() - inicioNavegador;
      despertar.ver({ vigilando: false });
    } else {
      despertar.ver({ vigilando: true, instante: INSTANTE, ahora: new Date(ahora).toISOString() });
    }
  };
  const despertar = crearDespertarAviso(leer);
  // Primera lectura del registro, al abrir la página.
  despertar.ver({ vigilando: true, instante: INSTANTE, ahora: new Date(ahoraServidor()).toISOString() });
  return { despertar, lecturas, cambio: () => cambio };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('despertarAviso — cálculo de la espera', () => {
  it('espera hasta el instante más 1 s, con tope de 30 minutos', () => {
    expect(esperaHasta(60_000)).toBe(60_000 + MARGEN_DESPERTAR_MS);
    expect(esperaHasta(2 * 24 * HORA)).toBe(TRAMO_DESPERTAR_MS);
  });

  it('pasado el instante insiste cada 2 s, 30 veces, y luego cada 30 s', () => {
    expect(esperaTrasInstante(1)).toBe(REINTENTO_RAPIDO_MS);
    expect(esperaTrasInstante(REINTENTOS_RAPIDOS)).toBe(REINTENTO_RAPIDO_MS);
    expect(esperaTrasInstante(REINTENTOS_RAPIDOS + 1)).toBe(REINTENTO_LENTO_MS);
  });
});

describe('despertarAviso — la página despierta sola', () => {
  it('sin recargar ni cambiar el foco, lee al llegar el instante', async () => {
    const e = escena({ faltaMs: 60_000 });
    expect(e.despertar.esperaArmada()).toBe(61_000);
    await vi.advanceTimersByTimeAsync(60_999);
    expect(e.lecturas).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(e.lecturas).toEqual([61_000]);
    expect(e.cambio()).toBe(61_000);
    // Ya no vigila: no queda nada armado.
    expect(e.despertar.esperaArmada()).toBeNull();
    await vi.advanceTimersByTimeAsync(10 * HORA);
    expect(e.lecturas).toHaveLength(1);
  });

  it.each([
    ['3 horas adelantado', 3 * HORA],
    ['3 horas atrasado', -3 * HORA],
  ])('con el reloj del navegador %s ocurre igual: usa la hora del servidor', async (_nombre, desvio) => {
    const e = escena({ faltaMs: 60_000, desvioNavegadorMs: desvio });
    expect(e.despertar.esperaArmada()).toBe(61_000);
    await vi.advanceTimersByTimeAsync(60_999);
    expect(e.lecturas).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(e.cambio()).toBe(61_000);
  });

  it('con una espera de 2 días se rearma en tramos de 30 minutos', async () => {
    const dosDias = 48 * HORA;
    const e = escena({ faltaMs: dosDias });
    expect(e.despertar.esperaArmada()).toBe(TRAMO_DESPERTAR_MS);

    await vi.advanceTimersByTimeAsync(3 * TRAMO_DESPERTAR_MS);
    expect(e.lecturas).toEqual([TRAMO_DESPERTAR_MS, 2 * TRAMO_DESPERTAR_MS, 3 * TRAMO_DESPERTAR_MS]);
    expect(e.despertar.esperaArmada()).toBe(TRAMO_DESPERTAR_MS);
    expect(e.cambio()).toBeNull();

    // Llega al instante: 96 tramos exactos; la lectura número 96 cae justo en la hora y la siguiente la confirma.
    await vi.advanceTimersByTimeAsync(dosDias - 3 * TRAMO_DESPERTAR_MS + REINTENTO_RAPIDO_MS);
    expect(e.cambio()).not.toBeNull();
    expect(e.cambio()).toBeLessThanOrEqual(dosDias + REINTENTO_RAPIDO_MS);
    expect(e.cambio()).toBeGreaterThanOrEqual(dosDias);
    expect(e.despertar.esperaArmada()).toBeNull();
  });

  it('si llegó la hora y el registro sigue en vigilando, insiste cada 2 s (30 veces) y luego cada 30 s', async () => {
    const e = escena({ faltaMs: 5_000, pegadoEnVigilando: true });
    await vi.advanceTimersByTimeAsync(6_000); // primera lectura: ya es la hora y no cambió
    expect(e.lecturas).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(REINTENTOS_RAPIDOS * REINTENTO_RAPIDO_MS);
    expect(e.lecturas).toHaveLength(1 + REINTENTOS_RAPIDOS);
    expect(e.despertar.esperaArmada()).toBe(REINTENTO_LENTO_MS);
    await vi.advanceTimersByTimeAsync(3 * REINTENTO_LENTO_MS);
    expect(e.lecturas).toHaveLength(1 + REINTENTOS_RAPIDOS + 3);
  });

  it('una lectura que no responde se repite; fuera de vigilando no se arma nada', async () => {
    let lecturas = 0;
    const d = crearDespertarAviso(() => { lecturas += 1; });
    d.fallo();
    expect(d.esperaArmada()).toBeNull(); // no estaba vigilando

    d.ver({ vigilando: true, instante: INSTANTE, ahora: new Date(Date.parse(INSTANTE) - 10_000).toISOString() });
    await vi.advanceTimersByTimeAsync(11_000);
    expect(lecturas).toBe(1);
    d.fallo(); // esa lectura no respondió
    expect(d.esperaArmada()).toBe(REINTENTO_RAPIDO_MS);
    await vi.advanceTimersByTimeAsync(REINTENTO_RAPIDO_MS);
    expect(lecturas).toBe(2);

    d.detener();
    expect(d.esperaArmada()).toBeNull();
  });

  it('una lectura por foco rearma el despertar con la espera nueva, sin duplicarlo', async () => {
    let lecturas = 0;
    const d = crearDespertarAviso(() => { lecturas += 1; });
    const hace = (faltaMs: number) => d.ver({ vigilando: true, instante: INSTANTE, ahora: new Date(Date.parse(INSTANTE) - faltaMs).toISOString() });
    hace(60_000);
    await vi.advanceTimersByTimeAsync(20_000);
    hace(40_000); // la persona volvió a la pestaña y la página leyó
    expect(d.esperaArmada()).toBe(41_000);
    await vi.advanceTimersByTimeAsync(41_000);
    expect(lecturas).toBe(1);
  });
});
