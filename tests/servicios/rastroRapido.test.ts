import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Caso, Clasificacion, CrearEntradaRespuesta, EventoCaso, ResumenCaso, ResumenSuscripcion,
  type Contenedor, type EventoNuevo, type RastroRapido,
} from '@/contracts';
import { casoV2Ejemplo } from '@/fakes';
import { reiniciarEnv } from '@/lib/env';
import { prepararProcesamiento, TOPE_RASTRO_MS } from '@/services/entradas/procesar';
import { resumenDeCaso } from '@/services/resumen';

const ANTES: Clasificacion = {
  tipo: 'boleta', confianza: 0.93, pais: 'MX', paisOrigen: 'documento', senales: ['Moneda MXN'], resumen: 'Ticket de Tienda Demo',
};
const RAPIDO: RastroRapido = { decision: 'usado', tipo: 'pase_abordar', confianza: 0.92, ms: 110 };

afterEach(() => { reiniciarEnv(); });

describe('contrato: rastro del clasificador rápido', () => {
  it('lo guardado antes, sin rastro, se lee igual que hoy', () => {
    expect(Clasificacion.parse(ANTES)).toEqual(ANTES);
    expect('rapido' in Clasificacion.parse(ANTES)).toBe(false);
    expect(CrearEntradaRespuesta.parse({ id: 'e1', clasificacion: ANTES })).toEqual({ id: 'e1', clasificacion: ANTES });
    const evento = { seq: 1, ts: '2026-12-11T20:00:00.000Z', runId: 'r1', tipo: 'entrada.clasificada', clasificacion: ANTES };
    expect(EventoCaso.parse(evento)).toEqual(evento);
    const caso = casoV2Ejemplo('defecto', { clasificacion: ANTES });
    expect(Caso.parse(JSON.parse(JSON.stringify(caso))).clasificacion).toEqual(ANTES);
  });

  it('solo admite datos estructurados acotados', () => {
    expect(Clasificacion.parse({ ...ANTES, rapido: RAPIDO }).rapido).toEqual(RAPIDO);
    for (const rapido of [
      { ...RAPIDO, decision: 'Clasificador rápido: pase de abordar' },
      { ...RAPIDO, confianza: 1.2 },
      { ...RAPIDO, ms: -1 },
      { ...RAPIDO, ms: 1.5 },
      { ...RAPIDO, tipo: 'factura' },
    ]) {
      expect(Clasificacion.safeParse({ ...ANTES, rapido }).success).toBe(false);
    }
    // Una clave extra (por ejemplo, un código HTTP) no se guarda.
    expect(Clasificacion.parse({ ...ANTES, rapido: { decision: 'error', ms: 5, estado: 401 } }).rapido).toEqual({ decision: 'error', ms: 5 });
  });

  it('/privacidad informa el segundo servicio de clasificación (revisión #94, punto 1)', () => {
    const pagina = readFileSync('src/app/(landing)/privacidad/page.tsx', 'utf8').replace(/\s+/g, ' ');
    expect(pagina).toContain('un segundo servicio de clasificación, TypeSafe, ve la foto solo para decir qué tipo de documento es');
  });

  it('los resúmenes públicos no exponen la clasificación ni el rastro', () => {
    for (const forma of [ResumenCaso.shape, ResumenSuscripcion.shape]) {
      expect(Object.keys(forma)).not.toContain('clasificacion');
      expect(Object.keys(forma)).not.toContain('rapido');
    }
    const resumen = resumenDeCaso(casoV2Ejemplo('defecto', { clasificacion: { ...ANTES, rapido: RAPIDO } }), 'https://reclamo.example.com');
    expect(JSON.stringify(resumen)).not.toMatch(/rapido|clasificacion/);
    const suscripcion = {
      id: 's1', tipo: 'suscripcion', estado: 'recibido', estadoTexto: 'Recibida', servicio: null, fechaCobro: null,
      montoTexto: null, actualizadoEn: '2026-12-11T20:00:00.000Z',
    };
    expect(ResumenSuscripcion.safeParse(suscripcion).success).toBe(true);
    expect(ResumenSuscripcion.safeParse({ ...suscripcion, rapido: RAPIDO }).success).toBe(false);
  });
});

describe('procesar: el rastro es el primer paso de la corrida', () => {
  function contenedorCon(clasificacion: Clasificacion | null, escribir: () => Promise<void> = async () => undefined) {
    const caso = casoV2Ejemplo('defecto', { estado: 'recibido', pais: 'MX', clasificacion });
    const orden: string[] = [];
    // Registra el orden y conserva el comportamiento inyectado (rechazo o escritura pendiente).
    const agregarEvento = vi.fn(async () => { orden.push('evento'); await escribir(); });
    const procesarCaso = vi.fn(async () => { orden.push('procesar'); });
    const contenedor = {
      servicios: {
        casos: {
          leer: vi.fn(async () => caso),
          iniciarCorrida: vi.fn(async () => ({ resultado: 'iniciada', runId: 'run-1' })),
          agregarEvento,
          cerrarCorrida: vi.fn(async () => caso),
        },
      },
      procesarCaso,
    } as unknown as Contenedor;
    return { contenedor, agregarEvento, procesarCaso, orden };
  }

  it('con rastro, emite el paso del lector antes del equipo', async () => {
    const { contenedor, agregarEvento, orden } = contenedorCon({ ...ANTES, rapido: RAPIDO });
    const trabajo = await prepararProcesamiento(contenedor, { tipo: 'reclamo', id: 'caso-1', url: '/caso/caso-1' });
    expect(agregarEvento).not.toHaveBeenCalled();
    await trabajo!();
    expect(orden).toEqual(['evento', 'procesar']);
    expect(agregarEvento).toHaveBeenCalledWith('caso-1', 'run-1', {
      tipo: 'agente.paso', agente: 'lector', texto: 'Clasificador rápido: pase de abordar · 0,92 · 0,11 s',
      herramienta: 'ver_imagen', enlace: null,
    } satisfies EventoNuevo);
  });

  it('cuando Jev dudó, el tablero lo dice', async () => {
    const { contenedor, agregarEvento } = contenedorCon({ ...ANTES, rapido: { decision: 'tiempo', ms: 3000 } });
    await (await prepararProcesamiento(contenedor, { tipo: 'reclamo', id: 'caso-1', url: '/caso/caso-1' }))!();
    expect(agregarEvento).toHaveBeenCalledWith('caso-1', 'run-1', expect.objectContaining({ texto: 'Clasificador rápido dudó; revisa Claude' }));
  });

  it.each([null, ANTES])('sin rastro (%o) no emite nada nuevo', async clasificacion => {
    const { contenedor, agregarEvento, procesarCaso } = contenedorCon(clasificacion);
    await (await prepararProcesamiento(contenedor, { tipo: 'reclamo', id: 'caso-1', url: '/caso/caso-1' }))!();
    expect(agregarEvento).not.toHaveBeenCalled();
    expect(procesarCaso).toHaveBeenCalledOnce();
  });

  it('si el evento no se puede escribir, el caso se procesa igual', async () => {
    const { contenedor, procesarCaso, agregarEvento } = contenedorCon({ ...ANTES, rapido: RAPIDO }, async () => {
      throw new Error('Redis caído');
    });
    await (await prepararProcesamiento(contenedor, { tipo: 'reclamo', id: 'caso-1', url: '/caso/caso-1' }))!();
    await expect(agregarEvento.mock.results[0]!.value).rejects.toThrow('Redis caído');
    expect(procesarCaso).toHaveBeenCalledOnce();
  });

  it('una escritura del rastro que no termina no detiene el caso más de TOPE_RASTRO_MS (revisión #94, punto 4)', async () => {
    vi.useFakeTimers();
    try {
      const { contenedor, procesarCaso } = contenedorCon({ ...ANTES, rapido: RAPIDO }, () => new Promise<void>(() => {}));
      const trabajo = (await prepararProcesamiento(contenedor, { tipo: 'reclamo', id: 'caso-1', url: '/caso/caso-1' }))!();
      await vi.advanceTimersByTimeAsync(TOPE_RASTRO_MS - 1);
      expect(procesarCaso).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await trabajo;
      expect(procesarCaso).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
