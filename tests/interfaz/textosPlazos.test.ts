// R10 en la interfaz: la certeza del vencimiento no se confunde con la de la fecha base.
import { describe, expect, it } from 'vitest';
import type { Plazo } from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { certezaVencimiento, textoBase, textoChip } from '@/components/plazos/textosPlazos';

const base = casoV2Ejemplo('plazos').plazos[0] as Plazo;
const plazo = (c: Partial<Plazo>): Plazo => ({ ...base, base: 'entrega', desde: '2026-12-11', vence: '2026-12-18', ...c });

describe('textos de certeza', () => {
  it('una revocación con entrega confirmada pero en días hábiles sin feriados se muestra como estimada', () => {
    const p = plazo({ id: 'retracto', certeza: 'confirmada', diasHabilesSinFeriados: true, estado: 'vigente', diasRestantes: 7 });
    expect(certezaVencimiento(p)).toBe('Fecha estimada');
    expect(textoBase(p)).toBe('Fecha estimada · Contamos desde que lo recibiste (11 de diciembre de 2026)');
    expect(textoChip(p)).toBe('Quedan 7 días (estimación)');
  });

  it('un mínimo legal nunca «vence»: dura al menos hasta su fecha', () => {
    const p = plazo({ id: 'garantia_legal', certeza: 'minimo_legal', diasHabilesSinFeriados: false, estado: 'por_vencer', diasRestantes: 0 });
    expect(textoChip(p)).toBe('Al menos hasta hoy');
    expect(textoChip(p)).not.toMatch(/Vence/);
    expect(textoBase(p)?.startsWith('Mínimo legal')).toBe(true);
  });

  it('una fecha base supuesta se nombra como supuesta', () => {
    const p = plazo({ id: 'retracto', certeza: 'estimada', diasHabilesSinFeriados: true });
    expect(textoBase(p)).toContain(', fecha supuesta)');
  });

  it('confirmada y en días naturales: «Fecha confirmada»', () => {
    const p = plazo({ id: 'reclamo_directo', certeza: 'confirmada', diasHabilesSinFeriados: false, estado: 'vigente', diasRestantes: 43 });
    expect(certezaVencimiento(p)).toBe('Fecha confirmada');
    expect(textoChip(p)).toBe('Quedan 43 días');
  });
});
