// Observaciones de QA con las banderas encendidas: ejemplo del relato por tipo y fecha de «Envíame mis enlaces».
import { describe, expect, it } from 'vitest';
import { EJEMPLO_RELATO_NEUTRO, ejemploRelato } from '@/components/entrada/textosEntrada';
import { INICIO_INDICE_CORREO, hoyLocal, textoDesdeIndice } from '@/components/misCasos/inicioIndice';

describe('ejemplo del relato en la entrada única', () => {
  it('sin tipo todavía, el ejemplo es neutro', () => {
    expect(ejemploRelato(null)).toBe(EJEMPLO_RELATO_NEUTRO);
  });

  it('con un vuelo o un estado de cuenta, el ejemplo no habla de comprar una pantalla', () => {
    expect(ejemploRelato('pase_abordar')).toMatch(/vuelo/);
    expect(ejemploRelato('estado_cuenta')).toMatch(/cargo/);
    for (const tipo of ['pase_abordar', 'estado_cuenta', 'suscripcion'] as const) {
      expect(ejemploRelato(tipo)).not.toMatch(/pantalla/);
    }
    expect(ejemploRelato('boleta')).toMatch(/pantalla/);
  });
});

describe('«Envíame mis enlaces»: desde cuándo busca', () => {
  it('nombra el primer día del índice, el 11 de diciembre, no el 12', () => {
    expect(INICIO_INDICE_CORREO).toBe('2026-12-11');
    expect(textoDesdeIndice('2026-12-11')).toBe('Encuentra los casos que hiciste desde el 11 de diciembre.');
    expect(textoDesdeIndice('2027-01-05')).toBe('Encuentra los casos que hiciste desde el 11 de diciembre.');
  });

  it('nunca promete una fecha futura', () => {
    expect(textoDesdeIndice('2026-12-10')).toBe('Encuentra los casos que hiciste con este correo.');
  });

  it('hoy se toma en la zona horaria de quien mira, no en UTC', () => {
    // 11 de diciembre, 21:30 hora local: en UTC ya podría ser 12; la fecha local sigue siendo 11.
    expect(hoyLocal(new Date(2026, 11, 11, 21, 30))).toBe('2026-12-11');
  });
});
