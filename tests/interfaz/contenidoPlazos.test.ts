// Corte C7 · «Tus plazos» en la aprobación, por la ranura `contenidoTipo` de PantallaAprobacion.
import { describe, expect, it } from 'vitest';
import type { Plazo } from '@/contracts';
import { plazoMasProximo, plazosEnAprobacion } from '@/components/plazos/plazosAprobacion';
import { calcularPlazos } from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';

const plazos: Plazo[] = calcularPlazos({ pais: 'MX', fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' },
  '2026-12-11', { normas: NORMAS_TABLA }).plazos;

describe('«Tus plazos» en la aprobación', () => {
  it('con la bandera PLAZOS apagada no hay contenido propio: la aprobación queda idéntica a main', () => {
    expect(plazos.length).toBeGreaterThan(0);
    expect(plazosEnAprobacion({ plazos }, false)).toBeNull();
  });

  it('con la bandera encendida muestra los plazos del caso que tienen fecha', () => {
    const visibles = plazosEnAprobacion({ plazos }, true);
    expect(visibles?.map(p => p.id)).toEqual(plazos.filter(p => p.vence !== null && p.estado !== 'no_aplica' && p.estado !== 'falta_dato').map(p => p.id));
    expect(visibles?.length).toBeGreaterThan(0);
  });

  it('con la bandera encendida pero sin plazos con fecha, tampoco cambia la aprobación', () => {
    expect(plazosEnAprobacion({ plazos: [] }, true)).toBeNull();
    expect(plazosEnAprobacion({ plazos: plazos.map(p => ({ ...p, estado: 'falta_dato' as const, vence: null })) }, true)).toBeNull();
  });

  it('el compacto muestra primero el plazo vigente que vence antes', () => {
    const p = plazoMasProximo(plazos);
    expect(p).not.toBeNull();
    expect(['vigente', 'por_vencer']).toContain(p!.estado);
    const vigentes = plazos.filter(x => x.vence && (x.estado === 'vigente' || x.estado === 'por_vencer'));
    expect(vigentes.every(x => (x.vence ?? '') >= (p!.vence ?? ''))).toBe(true);
    expect(plazoMasProximo([])).toBeNull();
  });
});
