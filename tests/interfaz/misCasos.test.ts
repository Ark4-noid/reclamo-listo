import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CasoGuardado } from '@/contracts';
import {
  CLAVE_CASOS, MAXIMO_CASOS, almacenDisponible, guardarCaso, interpretarCasos, leerCasos, quitarCaso, quitarTodos,
} from '@/components/misCasos/casosGuardados';
import {
  enParalelo, filaDeResumenCaso, filaDeResumenSuscripcion, grupoDe, ordenarCasos, llaveCaso, type EstadoFila,
} from '@/components/misCasos/estadoCaso';

/** localStorage mínimo en memoria. `roto` simula el modo privado estricto (lanza al escribir). */
function crearStorage(roto = false): Storage {
  const datos = new Map<string, string>();
  return {
    get length() { return datos.size; },
    clear: () => datos.clear(),
    getItem: k => datos.get(k) ?? null,
    key: i => [...datos.keys()][i] ?? null,
    removeItem: k => { datos.delete(k); },
    setItem: (k, v) => { if (roto) throw new Error('QuotaExceededError'); datos.set(k, String(v)); },
  };
}

const ID = (n: number) => `caso_${String(n).padStart(21, '0')}`;
let s: Storage;

beforeEach(() => {
  s = crearStorage();
  (globalThis as { window?: unknown }).window = new EventTarget();
});
afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe('lista local rl.casos.v1', () => {
  it('guarda la forma mínima, sin datos personales (EV-42)', () => {
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'Tienda Centro', subtipo: 'defecto' }, new Date('2026-12-12T15:00:00Z'), s);
    const crudo = JSON.parse(s.getItem(CLAVE_CASOS)!) as Record<string, unknown>[];
    expect(crudo).toEqual([{ tipo: 'reclamo', id: ID(1), titulo: 'Tienda Centro', subtipo: 'defecto', guardadoEn: '2026-12-12T15:00:00.000Z' }]);
    expect(Object.keys(crudo[0]!).sort()).toEqual(['guardadoEn', 'id', 'subtipo', 'tipo', 'titulo']);
    expect(s.getItem(CLAVE_CASOS)).not.toMatch(/@|nombre|correo|monto|carta/i);
  });

  it('el esquema rechaza cualquier campo extra (nombre, correo, monto)', () => {
    const base = { tipo: 'reclamo', id: ID(1), titulo: 'X', subtipo: null, guardadoEn: '2026-12-12T15:00:00.000Z' };
    expect(CasoGuardado.safeParse(base).success).toBe(true);
    for (const extra of [{ correo: 'a@b.cl' }, { nombre: 'Ana' }, { monto: 10 }, { carta: '...' }]) {
      expect(CasoGuardado.safeParse({ ...base, ...extra }).success).toBe(false);
    }
  });

  it('al reabrir un caso conserva su fecha y actualiza el título', () => {
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: '', subtipo: null }, new Date('2026-12-12T15:00:00Z'), s);
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'Tienda Centro', subtipo: 'vuelo' }, new Date('2026-12-13T15:00:00Z'), s);
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: '', subtipo: null }, new Date('2026-12-14T15:00:00Z'), s);
    expect(leerCasos(s)).toEqual([{ tipo: 'reclamo', id: ID(1), titulo: 'Tienda Centro', subtipo: 'vuelo', guardadoEn: '2026-12-12T15:00:00.000Z' }]);
  });

  it('máximo 50, los más recientes primero', () => {
    for (let i = 0; i < 55; i++) guardarCaso({ tipo: 'reclamo', id: ID(i), titulo: `T${i}`, subtipo: null }, new Date(Date.UTC(2026, 11, 1, 0, i)), s);
    const casos = leerCasos(s);
    expect(casos).toHaveLength(MAXIMO_CASOS);
    expect(casos[0]!.id).toBe(ID(54));
    expect(casos.at(-1)!.id).toBe(ID(5));
  });

  it('tolera datos corruptos: descarta lo inválido y los repetidos', () => {
    expect(interpretarCasos('{no es json')).toEqual([]);
    expect(interpretarCasos('{"a":1}')).toEqual([]);
    const bueno = { tipo: 'suscripcion', id: ID(2), titulo: 'Cine Demo', subtipo: null, guardadoEn: '2026-12-12T15:00:00.000Z' };
    const texto = JSON.stringify([null, 3, { tipo: 'otro' }, { ...bueno, correo: 'x@y.cl' }, bueno, bueno, { ...bueno, id: 'corto' }]);
    expect(interpretarCasos(texto)).toEqual([bueno]);
    s.setItem(CLAVE_CASOS, '}}}');
    guardarCaso({ tipo: 'reclamo', id: ID(3), titulo: 'Nuevo', subtipo: null }, new Date(), s);
    expect(leerCasos(s).map(c => c.id)).toEqual([ID(3)]);
  });

  it('quitar uno o todos solo toca la lista local (EV-43)', () => {
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'A', subtipo: null }, new Date('2026-12-12T15:00:00Z'), s);
    guardarCaso({ tipo: 'suscripcion', id: ID(1), titulo: 'B', subtipo: null }, new Date('2026-12-12T16:00:00Z'), s);
    quitarCaso('reclamo', ID(1), s);
    expect(leerCasos(s).map(llaveCaso)).toEqual([`suscripcion:${ID(1)}`]);
    quitarTodos(s);
    expect(s.getItem(CLAVE_CASOS)).toBeNull();
  });

  it('sin almacenamiento o con almacenamiento que lanza, no rompe', () => {
    const roto = crearStorage(true);
    expect(almacenDisponible(roto)).toBe(false);
    expect(almacenDisponible(null)).toBe(false);
    expect(almacenDisponible(s)).toBe(true);
    expect(() => guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'A', subtipo: null }, new Date(), roto)).not.toThrow();
    expect(leerCasos(null)).toEqual([]);
  });

  it('avisa a la pestaña cuando cambia la lista', () => {
    let avisos = 0;
    (globalThis as unknown as { window: EventTarget }).window.addEventListener('rl:casos', () => { avisos++; });
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'A', subtipo: null }, new Date(), s);
    guardarCaso({ tipo: 'reclamo', id: ID(1), titulo: 'A', subtipo: null }, new Date(), s); // sin cambios
    expect(avisos).toBe(1);
  });
});

describe('filas de Mis casos', () => {
  it('estados de reclamo y suscripción a chip', () => {
    expect(filaDeResumenCaso({ estado: 'listo_para_aprobar', estadoTexto: 'Carta lista', tienda: 'X' })).toMatchObject({ chip: 'te-toca' });
    expect(filaDeResumenCaso({ estado: 'enviado', estadoTexto: 'Enviado', tienda: null })).toMatchObject({ chip: 'enviado' });
    expect(filaDeResumenCaso({ estado: 'error', estadoTexto: '', tienda: null })).toMatchObject({ chip: 'problema' });
    expect(filaDeResumenSuscripcion({ estado: 'toca_decidir', estadoTexto: '', servicio: 'Cine Demo' })).toMatchObject({ chip: 'te-toca', titulo: 'Cine Demo' });
    expect(filaDeResumenSuscripcion({ estado: 'vigilando', estadoTexto: '', servicio: null })).toMatchObject({ chipTexto: 'Vigilando' });
  });

  it('primero lo que le toca a la persona; después, por fecha', () => {
    const c = (n: number, hora: number) => ({ tipo: 'reclamo' as const, id: ID(n), titulo: '', subtipo: null, guardadoEn: `2026-12-12T${String(hora).padStart(2, '0')}:00:00.000Z` });
    const casos = [c(1, 10), c(2, 12), c(3, 9), c(4, 11)];
    const estados = new Map<string, EstadoFila>([
      [llaveCaso(c(3, 9)), filaDeResumenCaso({ estado: 'listo_para_aprobar', estadoTexto: '', tienda: null })],
      [llaveCaso(c(2, 12)), filaDeResumenCaso({ estado: 'enviado', estadoTexto: '', tienda: null })],
      [llaveCaso(c(1, 10)), { tipo: 'vencido' }],
    ]);
    expect(ordenarCasos(casos, estados).map(x => x.id)).toEqual([ID(3), ID(2), ID(4), ID(1)]);
  });

  it('grupos: lo que espera a la persona, lo que sigue su curso y lo que ya terminó', () => {
    expect(grupoDe(filaDeResumenCaso({ estado: 'listo_para_aprobar', estadoTexto: '', tienda: null }))).toBe('te-toca');
    expect(grupoDe(filaDeResumenCaso({ estado: 'enviado', estadoTexto: '', tienda: null }))).toBe('en-curso');
    expect(grupoDe(filaDeResumenCaso({ estado: 'error', estadoTexto: '', tienda: null }))).toBe('en-curso');
    expect(grupoDe(filaDeResumenCaso({ estado: 'resuelto', estadoTexto: '', tienda: null }))).toBe('cerrados');
    expect(grupoDe({ tipo: 'vencido' })).toBe('cerrados');
    expect(grupoDe({ tipo: 'cargando' })).toBe('en-curso');
    expect(grupoDe(undefined)).toBe('en-curso');
  });

  it('las lecturas van con tope de 10 a la vez', async () => {
    let activas = 0;
    let maximo = 0;
    await enParalelo(Array.from({ length: 35 }, (_, i) => i), 10, async () => {
      activas++;
      maximo = Math.max(maximo, activas);
      await new Promise(r => setTimeout(r, 1));
      activas--;
    });
    expect(maximo).toBe(10);
  });
});

// QA del 12-12, C2: la fila de un caso resuelto decía «Resuelto» en el chip y otra vez en el texto.
describe('fila de un caso resuelto', () => {
  it('no repite la palabra del chip', async () => {
    const { SIGUIENTE_RESUELTO } = await import('@/components/misCasos/estadoCaso');
    const fila = filaDeResumenCaso({ estado: 'resuelto', estadoTexto: 'Resuelto', tienda: 'Aero Demo' });
    expect(fila).toMatchObject({ chip: 'resuelto', siguiente: SIGUIENTE_RESUELTO });
    expect(SIGUIENTE_RESUELTO).not.toMatch(/^Resuelto/);
  });

  it('los demás textos del resumen pasan tal cual', () => {
    expect(filaDeResumenCaso({ estado: 'enviado', estadoTexto: 'Enviado. Te recordamos revisar el 18 de diciembre', tienda: null }))
      .toMatchObject({ siguiente: 'Enviado. Te recordamos revisar el 18 de diciembre' });
    expect(filaDeResumenCaso({ estado: 'resuelto', estadoTexto: 'Resuelto el 12 de diciembre', tienda: null }))
      .toMatchObject({ siguiente: 'Resuelto el 12 de diciembre' });
  });
});

// QA del 12-12, C2: dos casos de la misma tienda («Coppel · Reclamo») no se distinguían en la lista.
describe('casos con el mismo nombre', () => {
  const guardado = (id: string, titulo: string, guardadoEn: string, subtipo: 'defecto' | 'cobro' = 'defecto') =>
    ({ tipo: 'reclamo' as const, id: `caso_${id}_0000000000000000`, titulo, subtipo, guardadoEn });

  it('llevan el día en que se guardaron; los únicos no llevan nada', async () => {
    const { distintivos } = await import('@/components/misCasos/estadoCaso');
    const a = guardado('a', 'Coppel', '2026-12-10T18:00:00.000Z');
    const b = guardado('b', 'coppel ', '2026-12-12T18:00:00.000Z');
    const otro = guardado('c', 'Casa Norte', '2026-12-12T18:00:00.000Z');
    const cobro = guardado('d', 'Coppel', '2026-12-12T18:00:00.000Z', 'cobro'); // otro tipo: ya se distingue
    const d = distintivos([a, b, otro, cobro], 'America/Mexico_City');
    expect(d.get(llaveCaso(a))).toMatch(/^10 dic\.?$/);
    expect(d.get(llaveCaso(b))).toMatch(/^12 dic\.?$/);
    expect(d.has(llaveCaso(otro))).toBe(false);
    expect(d.has(llaveCaso(cobro))).toBe(false);
  });

  it('si son del mismo día, suman la hora', async () => {
    const { distintivos } = await import('@/components/misCasos/estadoCaso');
    const a = guardado('a', 'Coppel', '2026-12-12T15:05:00.000Z');
    const b = guardado('b', 'Coppel', '2026-12-12T18:40:00.000Z');
    const d = distintivos([a, b], 'America/Mexico_City');
    expect(d.get(llaveCaso(a))).toMatch(/^12 dic\.?, 09:05$/);
    expect(d.get(llaveCaso(b))).toMatch(/^12 dic\.?, 12:40$/);
    expect(d.get(llaveCaso(a))).not.toBe(d.get(llaveCaso(b)));
  });
});
