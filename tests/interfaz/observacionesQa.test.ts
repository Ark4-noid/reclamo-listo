// Observaciones de QA con las banderas encendidas: ejemplo del relato por tipo y fecha de «Envíame mis enlaces».
import { describe, expect, it } from 'vitest';
import { EJEMPLO_RELATO_NEUTRO, ejemploRelato } from '@/components/entrada/textosEntrada';
import { TEXTO_DESDE_INDICE } from '@/components/misCasos/inicioIndice';
import { rotuloCartaArrepentimiento } from '@/components/plazos/textosPlazos';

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
  it('nombra el día en que se encendió el índice, el 11 de diciembre: un texto fijo, igual en servidor y cliente', () => {
    expect(TEXTO_DESDE_INDICE).toBe('Encuentra los casos que hiciste desde el 11 de diciembre.');
  });
});

describe('rótulo del paso que sigue a «Arrepentirme»', () => {
  it('en México, revocación; en cualquier otro país, retracto', () => {
    expect(rotuloCartaArrepentimiento('MX')).toBe('Preparar mi carta de revocación');
    expect(rotuloCartaArrepentimiento('CL')).toBe('Preparar mi carta de retracto');
  });
});

describe('«Envíame mis enlaces»: formato del correo (N4)', () => {
  it('lo que no tiene forma de correo da un error y no promete nada', async () => {
    const { ERROR_CORREO, errorDeCorreo } = await import('@/components/misCasos/correoEnlaces');
    for (const malo of ['mal escrito', 'sin-arroba.com', 'a@b', '@correo.com', 'a b@correo.com', '']) {
      expect(errorDeCorreo(malo), malo).toBe(ERROR_CORREO);
    }
    for (const bueno of ['nadie@example.com', '  mariana@example.com  ', 'a.b+c@sub.correo.cl']) {
      expect(errorDeCorreo(bueno), bueno).toBeUndefined();
    }
  });
});
