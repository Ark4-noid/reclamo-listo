// Núcleo puro de plazos (docs/spec/v2/06-garantia-retracto.md §3 y §8, con R10 y R11).
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NORMAS_REQUERIDAS, PREGUNTA_ENTREGA, SUPUESTO_FECHA_DESCARTADA, PREGUNTA_MODALIDAD, SUPUESTO_DESDE_COMPRA, SUPUESTO_SIN_FERIADOS,
  TEXTO_YA_PASO, calcularPlazos, type EntradaPlazos, type Plazo, type PlazoId, type ResultadoPlazos,
} from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';

const ctx = { normas: NORMAS_TABLA };

/** Fixture coherente: sin compra explícita, la compra es el mismo día de la entrega (o hoy). */
function mx(e: Partial<EntradaPlazos>, hoy = '2026-12-11'): ResultadoPlazos {
  const fechaCompra = e.fechaCompra ?? e.fechaEntrega ?? hoy;
  return calcularPlazos(
    { pais: 'MX', modalidad: 'a_distancia', tipo: 'producto', ...e, fechaCompra }, hoy, ctx,
  );
}

function plazo(r: ResultadoPlazos, id: PlazoId): Plazo {
  const p = r.plazos.find(x => x.id === id);
  if (!p) throw new Error(`no hay plazo ${id}`);
  return p;
}

describe('México: revocación (art. 56)', () => {
  it('EV-62: entregado el viernes 11-12-2026, vence el viernes 18-12 (5 días hábiles)', () => {
    const r = mx({ fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11' });
    const p = plazo(r, 'retracto');
    expect(p.vence).toBe('2026-12-18');
    expect(p.base).toBe('entrega');
    expect(p.certeza).toBe('confirmada');
    expect(p.diasHabilesSinFeriados).toBe(true);
    expect(p.supuestos).toContain(SUPUESTO_SIN_FERIADOS);
    expect(p.norma).toBe('mx-art56');
    expect(p.diasRestantes).toBe(7);
    expect(p.estado).toBe('vigente');
    expect(p.textoFecha).toBe('Hasta el 18 de diciembre de 2026 (estimación)');
  });

  it('viernes a viernes cruzando fin de mes y de año', () => {
    expect(plazo(mx({ fechaEntrega: '2026-12-25' }, '2026-12-25'), 'retracto').vence).toBe('2027-01-01');
    expect(plazo(mx({ fechaEntrega: '2027-01-29' }, '2027-01-29'), 'retracto').vence).toBe('2027-02-05');
  });

  it('entregado en sábado: cuenta desde el lunes siguiente', () => {
    expect(plazo(mx({ fechaEntrega: '2026-12-12' }, '2026-12-12'), 'retracto').vence).toBe('2026-12-18');
  });

  it('fecha de firma posterior a la entrega: la base es la firma (R10)', () => {
    const p = plazo(mx({ fechaCompra: '2026-12-01', fechaEntrega: '2026-12-07', fechaFirma: '2026-12-09' }), 'retracto');
    expect(p.base).toBe('firma');
    expect(p.desde).toBe('2026-12-09');
    expect(p.vence).toBe('2026-12-16');
    expect(p.certeza).toBe('confirmada');
  });

  it('entrega posterior a la firma: la base es la entrega', () => {
    const p = plazo(mx({ fechaCompra: '2026-12-01', fechaEntrega: '2026-12-09', fechaFirma: '2026-12-07' }), 'retracto');
    expect(p.base).toBe('entrega');
    expect(p.vence).toBe('2026-12-16');
  });

  it('EV-120 / EV-64: solo fecha de compra → estimada, con supuesto y pregunta por la entrega', () => {
    const p = plazo(mx({ fechaCompra: '2026-12-11' }), 'retracto');
    expect(p.certeza).toBe('estimada');
    expect(p.base).toBe('compra');
    expect(p.baseUsada).toBe('compra');
    expect(p.supuestos).toContain(SUPUESTO_DESDE_COMPRA);
    expect(p.pregunta).toBe(PREGUNTA_ENTREGA);
  });

  it('EV-122: plazo estimado ya pasado → «pudo terminar», nunca «vencido», acción visible', () => {
    const p = plazo(mx({ fechaCompra: '2026-11-02' }), 'retracto');
    expect(p.diasRestantes).toBeLessThan(0);
    expect(p.estado).toBe('pudo_terminar');
    expect(p.accionDisponible).toBe(true);
    expect(p.textoFecha).toBe('Según nuestra estimación, este plazo pudo terminar el 9 de noviembre de 2026.');
  });

  it('días hábiles sin feriados: aun con base confirmada, un plazo pasado no se declara vencido', () => {
    const p = plazo(mx({ fechaCompra: '2026-11-01', fechaEntrega: '2026-11-02' }), 'retracto');
    expect(p.certeza).toBe('confirmada');
    expect(p.estado).toBe('pudo_terminar');
    expect(p.accionDisponible).toBe(true);
  });

  it('por vencer: quedan 3 días o menos', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-07' }, '2026-12-11'), 'retracto');
    expect(p.vence).toBe('2026-12-14');
    expect(p.diasRestantes).toBe(3);
    expect(p.estado).toBe('por_vencer');
  });

  it('el último día todavía cuenta', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-04' }, '2026-12-11'), 'retracto');
    expect(p.diasRestantes).toBe(0);
    expect(p.estado).toBe('por_vencer');
  });

  it('EV-63: compra en tienda → revocación no_aplica, sin fecha y sin acción', () => {
    const r = mx({ modalidad: 'presencial' });
    const p = plazo(r, 'retracto');
    expect(p.estado).toBe('no_aplica');
    expect(p.vence).toBeNull();
    expect(p.accionDisponible).toBe(false);
    expect(r.plazos.some(x => x.id === 'garantia_ofrecida')).toBe(false);
  });

  it('modalidad desconocida → falta_dato con la pregunta Sí/No', () => {
    const p = plazo(mx({ modalidad: 'desconocida' }), 'retracto');
    expect(p.estado).toBe('falta_dato');
    expect(p.pregunta).toBe(PREGUNTA_MODALIDAD);
  });

  it('servicio: advierte la excepción de los diez días hábiles y no calcula reclamación de producto', () => {
    const r = mx({ tipo: 'servicio', fechaFirma: '2026-12-11' });
    expect(plazo(r, 'retracto').supuestos.join(' ')).toMatch(/diez días hábiles/);
    expect(plazo(r, 'reclamo_directo').estado).toBe('no_aplica');
  });
});

describe('México: reclamación directa (art. 93)', () => {
  it('EV-62: entregado el 11-12-2026 → hasta el 11-02-2027, confirmada', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-11' }), 'reclamo_directo');
    expect(p.vence).toBe('2027-02-11');
    expect(p.certeza).toBe('confirmada');
    expect(p.diasHabilesSinFeriados).toBe(false);
    expect(p.textoFecha).toBe('Hasta el 11 de febrero de 2027');
  });

  it('fin de mes: 31 de agosto + 2 meses = 31 de octubre; 31 de diciembre + 2 = 28 de febrero', () => {
    expect(plazo(mx({ fechaEntrega: '2026-08-31' }, '2026-08-31'), 'reclamo_directo').vence).toBe('2026-10-31');
    expect(plazo(mx({ fechaEntrega: '2026-12-31' }, '2026-12-31'), 'reclamo_directo').vence).toBe('2027-02-28');
  });

  it('año bisiesto: 31 de diciembre de 2027 + 2 meses = 29 de febrero de 2028', () => {
    expect(plazo(mx({ fechaEntrega: '2027-12-31' }, '2027-12-31'), 'reclamo_directo').vence).toBe('2028-02-29');
  });

  it('plazo confirmado ya pasado → vencido, con el texto de D7 y sin acción', () => {
    const p = plazo(mx({ fechaCompra: '2026-08-30', fechaEntrega: '2026-09-01' }), 'reclamo_directo');
    expect(p.estado).toBe('vencido');
    expect(p.textoFecha).toBe(TEXTO_YA_PASO);
    expect(p.accionDisponible).toBe(false);
  });

  it('plazo estimado ya pasado (sin fecha de entrega) → pudo_terminar', () => {
    const p = plazo(mx({ fechaCompra: '2026-09-01' }), 'reclamo_directo');
    expect(p.estado).toBe('pudo_terminar');
    expect(p.accionDisponible).toBe(true);
  });

  it('por vencer: quedan 15 días o menos', () => {
    expect(plazo(mx({ fechaEntrega: '2026-10-26' }, '2026-12-11'), 'reclamo_directo').estado).toBe('por_vencer');
    expect(plazo(mx({ fechaEntrega: '2026-10-28' }, '2026-12-11'), 'reclamo_directo').estado).toBe('vigente');
  });
});

describe('México: garantía ofrecida (art. 77)', () => {
  it('EV-121: garantía de 12 meses declarada → 12 meses, no 90 días', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-11', garantiaMeses: 12 }), 'garantia_ofrecida');
    expect(p.vence).toBe('2027-12-11');
    expect(p.certeza).toBe('confirmada');
    expect(p.textoFecha).toBe('Hasta el 11 de diciembre de 2027');
  });

  it('garantía de 12 meses sin fecha de entrega → estimada desde la compra', () => {
    const p = plazo(mx({ fechaCompra: '2026-12-11', garantiaMeses: 12 }), 'garantia_ofrecida');
    expect(p.vence).toBe('2027-12-11');
    expect(p.certeza).toBe('estimada');
  });

  it('garantía sin duración conocida → mínimo legal de 90 días, «al menos hasta»', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-11', ofrecidoConGarantia: true }), 'garantia_ofrecida');
    expect(p.vence).toBe('2027-03-11');
    expect(p.certeza).toBe('minimo_legal');
    expect(p.textoFecha).toBe('Al menos hasta el 11 de marzo de 2027');
    expect(p.textoFecha).not.toMatch(/vence/i);
  });

  it('una garantía declarada menor que el mínimo legal usa el mínimo', () => {
    const p = plazo(mx({ fechaEntrega: '2026-12-11', garantiaMeses: 1 }), 'garantia_ofrecida');
    expect(p.vence).toBe('2027-03-11');
    expect(p.certeza).toBe('minimo_legal');
  });

  it('EV-72: fin de mes, 31 de agosto + 6 meses = 28 de febrero', () => {
    expect(plazo(mx({ fechaEntrega: '2026-08-31', garantiaMeses: 6 }, '2026-09-01'), 'garantia_ofrecida').vence)
      .toBe('2027-02-28');
  });

  it('año bisiesto: 29 de febrero de 2028 + 12 meses = 28 de febrero de 2029', () => {
    expect(plazo(mx({ fechaEntrega: '2028-02-29', garantiaMeses: 12 }, '2028-03-01'), 'garantia_ofrecida').vence)
      .toBe('2029-02-28');
  });

  it('mínimo legal ya pasado → pudo_terminar, nunca vencido', () => {
    const p = plazo(mx({ fechaEntrega: '2026-01-05', ofrecidoConGarantia: true }), 'garantia_ofrecida');
    expect(p.estado).toBe('pudo_terminar');
    expect(p.accionDisponible).toBe(true);
  });

  it('EV-63: sin mención de garantía, no aparece', () => {
    expect(mx({}).plazos.map(p => p.id)).toEqual(['retracto', 'reclamo_directo']);
  });
});

describe('fuentes y normas (EV-70)', () => {
  it('cada plazo lleva su norma, su cita y un enlace https a la fuente', () => {
    const r = mx({ fechaEntrega: '2026-12-11', garantiaMeses: 12 });
    expect(r.plazos).toHaveLength(3);
    for (const p of r.plazos) {
      expect(NORMAS_REQUERIDAS.MX).toContain(p.norma);
      expect(p.cita).toMatch(/^artículo \d+ de la Ley Federal de Protección al Consumidor$/);
      expect(p.fuenteUrl).toMatch(/^https:\/\//);
      expect(p.supuestos.length).toBeLessThanOrEqual(3);
      for (const s of p.supuestos) expect(s.length).toBeLessThanOrEqual(160);
      expect(p.titulo.length).toBeLessThanOrEqual(60);
    }
  });

  it('rechaza una norma de otro país en la tabla', () => {
    const tabla = NORMAS_TABLA.map(n => (n.id === 'mx-art56' ? { ...n, pais: 'CL' as const } : n));
    expect(() => calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' }, '2026-12-11', { normas: tabla },
    )).toThrow(/otro país/);
  });

  it('no inventa normas: si falta una en la tabla, falla', () => {
    const tabla = NORMAS_TABLA.filter(n => n.id !== 'mx-art93');
    expect(() => calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-11', modalidad: 'presencial', tipo: 'producto' }, '2026-12-11', { normas: tabla },
    )).toThrow(/mx-art93/);
  });

  it('ningún texto dice «perdiste» ni «fuera de plazo» (EV-68)', () => {
    const casos = [
      mx({ fechaCompra: '2026-01-02' }), mx({ fechaCompra: '2026-01-02', fechaEntrega: '2026-01-05' }),
      mx({ fechaEntrega: '2026-01-05', ofrecidoConGarantia: true }),
    ];
    const texto = JSON.stringify(casos);
    expect(texto).not.toMatch(/perdiste|fuera de plazo|venció/i);
  });
});

describe('Chile y países sin fechas (R11)', () => {
  const cl = (paisesConFechas?: readonly ('MX' | 'CL')[]) => calcularPlazos(
    { pais: 'CL', fechaCompra: '2026-12-09', fechaEntrega: '2026-12-09', modalidad: 'a_distancia', tipo: 'producto' },
    '2026-12-11', { normas: NORMAS_TABLA, paisesConFechas },
  );

  it('por defecto Chile no calcula fechas: pasos generales con su fuente', () => {
    const r = cl();
    expect(r.fechasCalculadas).toBe(false);
    expect(r.plazos).toEqual([]);
    expect(r.pasos.length).toBeGreaterThan(0);
    for (const p of r.pasos) if (p.norma) expect(p.fuenteUrl).toMatch(/^https:\/\//);
    expect(r.pasos.map(p => p.norma).filter(Boolean)).toEqual(['cl-art3bis', 'cl-art20', 'cl-art21']);
    expect(JSON.stringify(r.pasos)).not.toMatch(/\d{4}-\d{2}-\d{2}|de 20\d\d/);
    expect(JSON.stringify(r.pasos)).toMatch(/SERNAC/);
    expect(JSON.stringify(r.pasos)).not.toMatch(/presentamos/i);
  });

  it('encender CL en la lista no basta: sin regla registrada, sigue sin fechas', () => {
    expect(cl(['MX', 'CL']).fechasCalculadas).toBe(false);
  });

  it('México apagado en la lista: tampoco calcula', () => {
    const r = calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' }, '2026-12-11',
      { normas: NORMAS_TABLA, paisesConFechas: [] },
    );
    expect(r.fechasCalculadas).toBe(false);
    expect(r.plazos).toEqual([]);
  });

  it.each(['AR', 'toString', 'constructor', '__proto__', 'hasOwnProperty', '', 'mx'])(
    'país %s fuera de la lista cerrada → error recuperable con pasos como arreglo vacío (revisión #55, hallazgo 2)', pais => {
      const r = calcularPlazos(
        { pais: pais as 'MX', fechaCompra: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' }, '2026-12-11', ctx,
      );
      expect(r.error).toMatchObject({ codigo: 'PAIS_NO_VALIDO', campo: 'pais' });
      expect(r.pais).toBeNull();
      expect(Array.isArray(r.pasos)).toBe(true);
      expect(r.pasos).toEqual([]);
      expect(r.plazos).toEqual([]);
    });
});

describe('pureza y validación', () => {
  afterEach(() => vi.useRealTimers());

  it('no lee el reloj: el resultado depende solo de `hoy`', () => {
    const e: EntradaPlazos = { pais: 'MX', fechaCompra: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' };
    const a = calcularPlazos(e, '2026-12-11', ctx);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-06-15T12:00:00Z'));
    expect(calcularPlazos(e, '2026-12-11', ctx)).toEqual(a);
  });

  it('no muta la entrada ni la tabla', () => {
    const e: EntradaPlazos = { pais: 'MX', fechaCompra: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto', garantiaMeses: 12 };
    const copia = structuredClone(e);
    const tabla = structuredClone(NORMAS_TABLA);
    calcularPlazos(e, '2026-12-11', { normas: tabla });
    expect(e).toEqual(copia);
    expect(tabla).toEqual(NORMAS_TABLA);
  });

  it.each(['2026-02-30', '2026-13-01', '11-12-2026', ''])('fecha inválida %s → error recuperable, sin plazos', f => {
    const r = mx({ fechaCompra: f });
    expect(r.error).toMatchObject({ codigo: 'FECHA_INVALIDA', campo: 'fechaCompra' });
    expect(r.plazos).toEqual([]);
    expect(r.fechasCalculadas).toBe(false);
  });

  it.each([-1, 1.5, 241])('garantiaMeses = %s → error recuperable', m => {
    expect(mx({ garantiaMeses: m }).error).toMatchObject({ codigo: 'DATO_INVALIDO', campo: 'garantiaMeses' });
  });

  it('un `hoy` inválido es un error de programación: lanza', () => {
    expect(() => mx({}, '2026-02-30')).toThrow(/hoy inválido/);
  });
});

describe('cronología incoherente (revisión #55, hallazgo 1)', () => {
  it('entrega anterior a la compra: se descarta, el plazo queda estimado y la acción visible', () => {
    const r = calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-10', fechaEntrega: '2026-01-01', modalidad: 'a_distancia', tipo: 'producto' },
      '2026-12-11', ctx,
    );
    expect(r.error).toBeNull();
    expect(r.fechasDescartadas).toEqual(['fechaEntrega']);
    const p = plazo(r, 'reclamo_directo');
    expect(p.certeza).toBe('estimada');
    expect(p.base).toBe('compra');
    expect(p.vence).toBe('2027-02-10');
    expect(p.estado).not.toBe('vencido');
    expect(p.accionDisponible).toBe(true);
    expect(p.supuestos).toContain(SUPUESTO_FECHA_DESCARTADA);
    expect(p.pregunta).toBe(PREGUNTA_ENTREGA);
    for (const x of r.plazos) expect(x.estado).not.toBe('vencido');
  });

  it('compra futura: error recuperable, sin plazos ni acciones cerradas', () => {
    const r = calcularPlazos(
      { pais: 'MX', fechaCompra: '2027-01-01', fechaEntrega: '2027-01-01', modalidad: 'a_distancia', tipo: 'producto' },
      '2026-12-11', ctx,
    );
    expect(r.error).toMatchObject({ codigo: 'FECHA_FUTURA', campo: 'fechaCompra' });
    expect(r.pais).toBe('MX');
    expect(r.plazos).toEqual([]);
  });

  it('entrega futura: se descarta y no confirma nada', () => {
    const r = calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-10', fechaEntrega: '2027-01-01', modalidad: 'a_distancia', tipo: 'producto' },
      '2026-12-11', ctx,
    );
    expect(r.fechasDescartadas).toEqual(['fechaEntrega']);
    for (const p of r.plazos) if (p.vence) expect(p.certeza).toBe('estimada');
  });

  it('firma futura: no extiende la revocación', () => {
    const r = calcularPlazos(
      { pais: 'MX', fechaCompra: '2026-12-01', fechaEntrega: '2026-12-02', fechaFirma: '2027-12-01', modalidad: 'a_distancia', tipo: 'producto' },
      '2026-12-11', ctx,
    );
    expect(r.fechasDescartadas).toEqual(['fechaFirma']);
    const p = plazo(r, 'retracto');
    expect(p.base).toBe('entrega');
    expect(p.vence).toBe('2026-12-09');
  });

  it('fechas coherentes: nada se descarta', () => {
    expect(mx({ fechaCompra: '2026-12-01', fechaEntrega: '2026-12-03', fechaFirma: '2026-12-02' }).fechasDescartadas).toEqual([]);
  });
});
