// Corte L0: toda norma nueva de la v2 tiene cita, fuente oficial https y fecha de verificación.
import { describe, expect, it } from 'vitest';
import { NORMAS_COBROS } from '@/legal/cobros';
import { NORMAS_PLAZOS } from '@/legal/plazos';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';
import type { NormaVerificada } from '@/legal/norma-verificada';

const TODAS: readonly NormaVerificada[] = [...NORMAS_PLAZOS, ...NORMAS_VUELOS_MX, ...NORMAS_COBROS];

// Hosts oficiales aceptados como fuente (una reproducción privada no cuenta).
const HOSTS_OFICIALES = new Set([
  'www.ordenjuridico.gob.mx', 'www.diputados.gob.mx', 'www.dof.gob.mx', 'www.condusef.gob.mx', 'www.bcn.cl',
]);

// Ids que fija la spec v2 (06, 07 y 08).
const IDS_SPEC = [
  'mx-art56', 'cl-art3bis', 'cl-art20', 'cl-art21',
  'mx-lac47bis-v-a', 'mx-lac47bis-v-b', 'mx-lac47bis-vi', 'mx-lac47bis-pago',
  'mx-ltosf23-plazo', 'mx-ltosf23-dictamen', 'mx-ltosf23-buro',
  'cl-ley20009-aviso', 'cl-ley20009-respaldo', 'cl-ley20009-restitucion',
];

describe('normas verificadas de la v2 (L0)', () => {
  it('trae exactamente los ids de la spec, sin repetir', () => {
    const ids = TODAS.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...IDS_SPEC].sort());
  });

  it.each(TODAS.map((n) => [n.id, n] as const))('%s tiene cita, fuente https oficial y verificadoEl', (_id, n) => {
    expect(n.cita).toContain(n.articulo);
    expect(n.cita).toContain(n.ley);
    expect(n.resumen.length).toBeGreaterThan(40);
    expect(n.citaTextual.length).toBeGreaterThan(20);
    expect(n.citaTextual.length).toBeLessThanOrEqual(200);
    expect(n.version).not.toBe('');

    const url = new URL(n.fuenteUrl);
    expect(url.protocol).toBe('https:');
    expect(HOSTS_OFICIALES.has(url.host)).toBe(true);

    expect(n.verificadoEl).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(n.verificadoEl))).toBe(false);
  });

  it('el prefijo del id coincide con el país', () => {
    for (const n of TODAS) expect(n.id.startsWith(n.pais === 'MX' ? 'mx-' : 'cl-')).toBe(true);
  });

  it('los artículos de Chile enlazan al artículo exacto en LeyChile', () => {
    for (const n of TODAS.filter((x) => x.pais === 'CL')) {
      expect(new URL(n.fuenteUrl).searchParams.get('idParte')).toMatch(/^\d+$/);
    }
  });

  it('ninguna norma de Chile cita una cifra fija en UF como tope', () => {
    const restitucion = NORMAS_COBROS.find((n) => n.id === 'cl-ley20009-restitucion');
    expect(restitucion?.resumen).toContain('entre 15 y 35 UF');
    expect(restitucion?.resumen).not.toMatch(/hasta 35 UF/i);
  });
  // Revisión cruzada del PR #53: condiciones del texto oficial que el dato debe llevar.
  const norma = (id: string): NormaVerificada => {
    const n = TODAS.find((x) => x.id === id);
    if (!n) throw new Error(`falta ${id}`);
    return n;
  };
  const texto = (n: NormaVerificada): string => [n.resumen, n.cuandoUsar, ...(n.salvedades ?? [])].join(' ');

  it('la restitución de la Ley 20.009 lleva la suspensión del art. 5 bis y no promete el excedente', () => {
    const n = norma('cl-ley20009-restitucion');
    expect(n.articulo).toContain('5 bis');
    expect(texto(n)).toMatch(/suspender la restitución de cualquier monto/);
    expect(texto(n)).toMatch(/juez de policía local/);
    expect(texto(n)).toMatch(/daño patrimonial/);
    expect(n.salvedades?.some((s) => s.startsWith('Sobre el umbral no hay devolución prometida'))).toBe(true);
  });

  it('el respaldo de la denuncia distingue entrega a tiempo, tardía y falta de respaldo', () => {
    const s = norma('cl-ley20009-respaldo').salvedades ?? [];
    expect(s).toHaveLength(3);
    expect(s.join(' ')).toMatch(/veinticuatro horas/);
    expect(s.join(' ')).toMatch(/treinta días corridos/);
  });

  it('el retracto chileno recoge servicios, deterioro imputable y exclusiones', () => {
    const t = texto(norma('cl-art3bis'));
    expect(t).toMatch(/antes de que se presten|antes de la prestación/);
    expect(t).toMatch(/servicios ya prestados|excluye lo ya prestado/);
    expect(t).toMatch(/deterioró por hecho imputable/);
    expect(t).toMatch(/uso personal/);
  });

  it('la garantía legal chilena separa bases por remedio, perecibles y suspensión', () => {
    const t = texto(norma('cl-art21'));
    expect(t).toMatch(/siete días/);
    expect(t).toMatch(/no se suspende/);
    expect(t).toMatch(/se suspenden mientras se ejerce/);
    expect(t).toMatch(/fecha de la boleta/);
  });
});
