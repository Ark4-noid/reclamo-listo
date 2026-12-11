import { describe, expect, it } from 'vitest';
import { TipoCaso } from '@/contracts';
import { obtenerModuloTipo } from '@/services/tipos';
import { sanearTextoConModulo } from '@/services/tipos/textoPersona';

const textos = ['', 'Una compra normal sin datos privados.', '[omitido]', '••••1111',
  'Tarjeta 4111 / 1111 / 1111 / 1111, titular Ana Ejemplo, saldo $12.345.',
  'Cuenta １２３４５６７８９０ y tarjeta ٤١١١ ١١١١ ١١١١ ١١١١.',
  'RUT 12.345.678-5; RFC ABCD010203XYZ; CURP ABCD010203HDFXXX01.',
  'Me cobraron 299 pesos el 2026-12-11 en Tienda Centro.', 'A'.repeat(4100)];

describe('contrato de saneamiento por módulo', () => {
  it.each(TipoCaso.options)('%s: todo gancho registrado es idempotente', tipo => {
    const modulo = obtenerModuloTipo(tipo);
    if (!modulo.sanearTextoPersona) return;
    for (const texto of textos) {
      const unaVez = modulo.sanearTextoPersona(texto);
      expect(typeof unaVez).toBe('string');
      expect(modulo.sanearTextoPersona(unaVez)).toBe(unaVez);
    }
  });

  it('recorta después de sanear, pero no aplica límite nuevo sin gancho', () => {
    const texto = 'SECRETO'.repeat(1000);
    expect(sanearTextoConModulo({ sanearTextoPersona: t => t.replaceAll('SECRETO', 'omitido') }, texto)).toBe('omitido'.repeat(1000).slice(0, 4000));
    expect(sanearTextoConModulo({}, texto)).toBe(texto);
  });

});
