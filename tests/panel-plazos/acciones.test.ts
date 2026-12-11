// Lógica de las acciones para agentes del panel «Plazos del consumidor».
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { CARPETA_PLAZOS, cargarAcciones, type AccionesPanel } from './apoyo/cargar';
import { erroresDeValor, type Nodo } from './apoyo/esquema';

type Accion = { name: string; input: Nodo; output: Nodo };
const manifiesto = JSON.parse(readFileSync(join(CARPETA_PLAZOS, 'panel.json'), 'utf8')) as { agent: { actions: Accion[] } };
const esquema = (nombre: string): Accion => {
  const a = manifiesto.agent.actions.find(x => x.name === nombre);
  if (!a) throw new Error(`sin acción ${nombre}`);
  return a;
};

let a: AccionesPanel;
beforeAll(async () => {
  a = await cargarAcciones();
});

type PlazoSalida = { id: string; vence?: string; certeza: string; estado: string; texto?: string; articulo: string; fuente: string; accionDisponible: boolean; diasRestantes?: number; pregunta?: string };
const plazos = (s: Record<string, unknown>) => s.plazos as PlazoSalida[];
const plazo = (s: Record<string, unknown>, id: string) => {
  const p = plazos(s).find(x => x.id === id);
  if (!p) throw new Error(`sin plazo ${id}`);
  return p;
};

/** Toda respuesta tiene que cumplir el `output` de su acción: si no, Deska la rechaza. */
function cumple(accion: string, salida: unknown, input?: unknown) {
  if (input !== undefined) expect(erroresDeValor(esquema(accion).input, input), 'entrada').toEqual([]);
  expect(erroresDeValor(esquema(accion).output, salida), 'salida').toEqual([]);
}

describe('calcular_plazos', () => {
  const base = { pais: 'MX', tipo: 'producto', enLinea: true };

  it('EV-62: viernes a viernes en días hábiles y reclamación de 2 meses, con artículo y fuente', () => {
    const input = { ...base, fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11' };
    const s = a.accionCalcularPlazos(input, '2026-12-11');
    cumple('calcular_plazos', s, input);
    expect(s.fechasCalculadas).toBe(true);
    expect(plazo(s, 'retracto')).toMatchObject({ vence: '2026-12-18', certeza: 'confirmada', diasRestantes: 7 });
    expect(plazo(s, 'retracto').articulo).toBe('artículo 56 de la Ley Federal de Protección al Consumidor');
    expect(plazo(s, 'retracto').fuente).toMatch(/^https:\/\//);
    expect(plazo(s, 'reclamo_directo').vence).toBe('2027-02-11');
    expect(s.aviso).toBe('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.');
    expect(s.siguiente).toContain('https://reclamo-listo-omega.vercel.app');
  });

  it('EV-120: solo fecha de compra → estimada y pregunta por la entrega', () => {
    const s = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-12-10' }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'retracto').certeza).toBe('estimada');
    expect(plazo(s, 'retracto').pregunta).toBe('¿Qué día lo recibiste?');
  });

  it('EV-121: garantía de 12 meses declarada', () => {
    const s = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-12-11', fechaEntrega: '2026-12-11', garantiaMeses: 12 }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'garantia_ofrecida')).toMatchObject({ vence: '2027-12-11', certeza: 'confirmada' });
  });

  it('garantía sin duración → mínimo legal «al menos hasta»', () => {
    const s = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-12-11', conGarantia: true }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'garantia_ofrecida').certeza).toBe('minimo_legal');
    expect(plazo(s, 'garantia_ofrecida').texto).toMatch(/^Al menos hasta el /);
  });

  it('EV-122: estimado ya pasado → pudo_terminar y acción disponible', () => {
    const s = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-11-02' }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'retracto')).toMatchObject({ estado: 'pudo_terminar', accionDisponible: true });
  });

  it('confirmado ya pasado → vencido, con el texto de D7', () => {
    const s = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-08-30', fechaEntrega: '2026-09-01' }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'reclamo_directo').estado).toBe('vencido');
    expect(plazo(s, 'reclamo_directo').texto).toBe('Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.');
  });

  it('bordes: fin de mes y año bisiesto', () => {
    const fm = a.accionCalcularPlazos({ ...base, fechaCompra: '2026-12-31', fechaEntrega: '2026-12-31' }, '2026-12-31');
    expect(plazo(fm, 'reclamo_directo').vence).toBe('2027-02-28');
    const bis = a.accionCalcularPlazos({ ...base, fechaCompra: '2027-12-31', fechaEntrega: '2027-12-31' }, '2028-01-02');
    expect(plazo(bis, 'reclamo_directo').vence).toBe('2028-02-29');
  });

  it('compra en tienda: la revocación sale como no_aplica, sin fecha', () => {
    const s = a.accionCalcularPlazos({ ...base, enLinea: false, fechaCompra: '2026-12-11' }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(plazo(s, 'retracto').estado).toBe('no_aplica');
    expect(plazo(s, 'retracto').vence).toBeUndefined();
  });

  it('Chile (R11): pasos generales sin fechas, cada artículo con su fuente', () => {
    const s = a.accionCalcularPlazos({ ...base, pais: 'CL', fechaCompra: '2026-12-09' }, '2026-12-11');
    cumple('calcular_plazos', s);
    expect(s.fechasCalculadas).toBe(false);
    expect(s.plazos).toEqual([]);
    const pasos = s.pasos as { texto: string; articulo?: string; fuente?: string }[];
    expect(pasos.length).toBeGreaterThan(0);
    for (const p of pasos) if (p.articulo) expect(p.fuente).toMatch(/^https:\/\/www\.bcn\.cl\//);
    expect(JSON.stringify(pasos)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it.each([
    [{ pais: 'AR', fechaCompra: '2026-12-11', tipo: 'producto', enLinea: true }, /país/],
    [{ pais: 'MX', fechaCompra: '11/12/2026', tipo: 'producto', enLinea: true }, /AAAA-MM-DD/],
    [{ pais: 'MX', fechaCompra: '2026-02-30', tipo: 'producto', enLinea: true }, /AAAA-MM-DD/],
    [{ pais: 'MX', fechaCompra: '2026-12-12', tipo: 'producto', enLinea: true }, /posterior a hoy/],
    [{ pais: 'MX', fechaCompra: '2026-12-10', fechaEntrega: '2026-12-01', tipo: 'producto', enLinea: true }, /anterior/],
    [{ pais: 'MX', fechaCompra: '1700-01-01', tipo: 'producto', enLinea: true }, /anterior al año 2000/],
  ])('entrada inválida → error legible y respuesta válida (%o)', (input, mensaje) => {
    const s = a.accionCalcularPlazos(input, '2026-12-11');
    expect(s.error).toMatch(mensaje);
    cumple('calcular_plazos', s);
  });
});

describe('armar_borrador_reclamo', () => {
  const base = {
    pais: 'MX', tienda: 'Tienda Centro', producto: 'Licuadora Demo', fechaCompra: '2026-12-08',
    problema: 'No enciende desde el primer día', enLinea: true, fechaEntrega: '2026-12-09',
  };

  it('cambio en México: cita los arts. 92 y 93 con su fuente y el enlace para enviarlo', () => {
    const input = { ...base, peticion: 'cambio', monto: 1299 };
    const s = a.accionArmarBorrador(input, '2026-12-11');
    cumple('armar_borrador_reclamo', s, input);
    expect(s.borrador).toContain('A quien corresponda en Tienda Centro:');
    expect(s.borrador).toContain('El 8 de diciembre de 2026 compré Licuadora Demo por $1,299.00 MXN a distancia. No enciende desde el primer día.');
    expect(s.borrador).toContain('artículos 92 y 93 de la Ley Federal de Protección al Consumidor');
    expect(s.leyes).toBe('artículos 92 y 93 de la Ley Federal de Protección al Consumidor');
    expect((s.fuentes as string[]).every(f => /: https:\/\//.test(f))).toBe(true);
    expect(s.plazo).toBe('Reclamar si falla: Hasta el 9 de febrero de 2027');
    expect(s.enlace).toBe('https://reclamo-listo-omega.vercel.app');
    expect(s.aviso).toBe('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.');
  });

  it('arrepentirme en México: art. 56, flete por cuenta de la persona, plazo en días hábiles', () => {
    const s = a.accionArmarBorrador({ ...base, peticion: 'arrepentirme' }, '2026-12-11');
    cumple('armar_borrador_reclamo', s);
    expect(s.borrador).toMatch(/artículo 56 .* revoco mi consentimiento/);
    expect(s.borrador).toContain('el flete y el seguro de la devolución corren por mi cuenta');
    expect(s.plazo).toBe('Arrepentirte de la compra: Hasta el 16 de diciembre de 2026 (estimación)');
  });

  it('arrepentirme sin compra a distancia: no arma borrador y explica por qué', () => {
    const s = a.accionArmarBorrador({ ...base, enLinea: false, peticion: 'arrepentirme' }, '2026-12-11');
    cumple('armar_borrador_reclamo', s);
    expect(s.borrador).toBeUndefined();
    expect(s.error).toMatch(/a distancia/);
  });

  it('reparación en México: art. 77 y nota de garantía', () => {
    const s = a.accionArmarBorrador({ ...base, peticion: 'reparacion' }, '2026-12-11');
    cumple('armar_borrador_reclamo', s);
    expect(s.leyes).toBe('artículo 77 de la Ley Federal de Protección al Consumidor');
    expect(s.notas).toMatch(/garantía/);
    expect(s.plazo).toMatch(/^Garantía del producto: Al menos hasta el /);
  });

  it('Chile: arts. 20 y 21, boleta, sin fechas de plazo', () => {
    const s = a.accionArmarBorrador({ ...base, pais: 'CL', peticion: 'devolucion', monto: 59990 }, '2026-12-11');
    cumple('armar_borrador_reclamo', s);
    expect(s.borrador).toContain('$59.990 CLP');
    expect(s.borrador).toContain('Adjunto la boleta de compra.');
    expect(s.leyes).toBe('artículos 20 y 21 de la Ley N.º 19.496');
    expect(s.plazo).toBeUndefined();
  });

  it('Chile, retracto: art. 3.º bis con la advertencia de exclusiones', () => {
    const s = a.accionArmarBorrador({ ...base, pais: 'CL', peticion: 'arrepentirme' }, '2026-12-11');
    cumple('armar_borrador_reclamo', s);
    expect(s.leyes).toBe('artículo 3.º bis de la Ley N.º 19.496');
    expect(s.notas).toMatch(/Puede que este producto esté excluido del retracto/);
  });

  it('textos prohibidos: nunca «abogado IA» ni que presentamos la queja ante la autoridad', () => {
    for (const pais of ['MX', 'CL']) for (const peticion of ['cambio', 'devolucion', 'reparacion', 'arrepentirme']) {
      const t = JSON.stringify(a.accionArmarBorrador({ ...base, pais, peticion }, '2026-12-11'));
      expect(t).not.toMatch(/abogado IA|presentamos tu (queja|reclamo)|perdiste|fuera de plazo/i);
    }
  });

  it.each(['toString', 'constructor', '__proto__', 'hasOwnProperty'])('petición heredada %s → error legible, sin excepción', peticion => {
    const s = a.accionArmarBorrador({ ...base, peticion }, '2026-12-11');
    expect(s.error).toMatch(/La petición debe ser/);
    cumple('armar_borrador_reclamo', s);
  });

  it('textos largos se recortan al esquema y faltantes dan error', () => {
    const largo = a.accionArmarBorrador({ ...base, peticion: 'cambio', problema: 'x'.repeat(5000), tienda: 't'.repeat(500) }, '2026-12-11');
    cumple('armar_borrador_reclamo', largo);
    const falta = a.accionArmarBorrador({ ...base, peticion: 'cambio', problema: '   ' }, '2026-12-11');
    expect(falta.error).toMatch(/Faltan/);
    cumple('armar_borrador_reclamo', falta);
  });
});

describe('despacho y consultas guardadas', () => {
  it('responder usa la fecha de hoy en la zona del país', () => {
    // 11-12-2026 03:00 UTC: en Ciudad de México todavía es 10-12.
    const ahora = new Date('2026-12-11T03:00:00Z');
    expect(a.hoyEn('MX', ahora)).toBe('2026-12-10');
    expect(a.hoyEn('CL', ahora)).toBe('2026-12-11');
    const s = a.responder('calcular_plazos', { pais: 'MX', fechaCompra: '2026-12-10', tipo: 'producto', enLinea: true }, ahora);
    expect(s?.hoy).toBe('2026-12-10');
  });

  it('una acción desconocida no responde', () => {
    expect(a.responder('borrar_todo', {}, new Date())).toBeNull();
    expect(a.responder('__proto__', {}, new Date())).toBeNull();
  });

  it('la consulta guardada no lleva tienda, producto ni relato', () => {
    const input = { pais: 'MX', tienda: 'Tienda Centro', producto: 'Licuadora Demo', fechaCompra: '2026-12-08', problema: 'Relato privado', peticion: 'cambio', enLinea: true };
    const ahora = new Date('2026-12-11T15:00:00Z');
    const salida = a.accionArmarBorrador(input, '2026-12-11');
    const c = a.resumenConsulta('armar_borrador_reclamo', input, salida, ahora);
    expect(JSON.stringify(c)).not.toMatch(/Tienda Centro|Licuadora|Relato privado/);
    expect(c).toMatchObject({ accion: 'armar_borrador_reclamo', pais: 'MX', fechaCompra: '2026-12-08', en: ahora.toISOString() });
  });

  it('la consulta de plazos resume el plazo más próximo', () => {
    const input = { pais: 'MX', fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', tipo: 'producto', enLinea: true };
    const c = a.resumenConsulta('calcular_plazos', input, a.accionCalcularPlazos(input, '2026-12-11'), new Date());
    expect(c.resultado).toBe('Arrepentirte de la compra: Hasta el 18 de diciembre de 2026 (estimación)');
  });

  it('la lista guarda las últimas consultas, las más nuevas primero, y descarta basura', () => {
    let lista: unknown = [{ basura: true }, 'x', null];
    for (let i = 0; i < a.MAX_CONSULTAS + 3; i += 1) {
      lista = a.agregarConsulta(lista, { en: `2026-12-11T10:${String(i).padStart(2, '0')}:00.000Z`, accion: 'calcular_plazos', pais: 'MX', fechaCompra: null, resultado: `r${i}` });
    }
    const final = a.normalizarConsultas(lista);
    expect(final).toHaveLength(a.MAX_CONSULTAS);
    expect(final[0]?.resultado).toBe(`r${a.MAX_CONSULTAS + 2}`);
    expect(a.normalizarConsultas('nada')).toEqual([]);
  });
});

describe('días restantes sin límites artificiales (revisión #66, hallazgo 2)', () => {
  it('una compra muy antigua pero admitida cumple el esquema de salida', () => {
    const s = a.accionCalcularPlazos({ pais: 'MX', fechaCompra: '2000-01-01', tipo: 'producto', enLinea: true, garantiaMeses: 240 }, '2026-12-11');
    expect(s.error).toBeUndefined();
    cumple('calcular_plazos', s);
  });
});
