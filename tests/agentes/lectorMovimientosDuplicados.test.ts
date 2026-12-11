import { describe, expect, it } from 'vitest';
import { filtrarLecturaMovimientos } from '@/agents/lectorMovimientos';
import type { Movimiento } from '@/contracts';
import { detectarAnomalias } from '@/services/cobros';

const fila = (comercio: string, n = 1): Movimiento => ({ n, fecha: '2026-12-11', comercio,
  comercioNormalizado: comercio.toUpperCase(), monto: 1299, moneda: 'MXN' });
const leer = (movimientos: Movimiento[]) => filtrarLecturaMovimientos({ legible: true, fechaCorte: '2026-12-11', movimientos });
const digitos = (texto: string) => texto.replace(/\D/g, '');

describe('saneamiento estable y detección real de duplicados', () => {
  it.each(['OXXO 1234', 'SPEI 1234567', 'MERPAGO 123456', '7-Eleven', 'Super 24'])('%s mantiene nombre y duplicado [1,2]', comercio => {
    const lectura = leer([fila(comercio), fila(comercio, 2)]);
    expect(lectura.movimientos.map(m => m.comercio)).toEqual([comercio, comercio]);
    expect(lectura.movimientos.map(m => m.comercioNormalizado)).toEqual([comercio.toUpperCase(), comercio.toUpperCase()]);
    const movimientos = lectura.movimientos.map(({ monto, ...m }) => ({ ...m, montoCentavos: Math.round(monto * 100) }));
    const r = detectarAnomalias({ movimientos, senal: { comercio } }, '2026-12-11');
    expect(r.error).toBeNull();
    expect(r.deteccion?.anomalias).toContainEqual(expect.objectContaining({ tipo: 'duplicado', movimientos: [1, 2] }));
    expect(r.deteccion?.senalados).toEqual([2]);
  });

  it('el mismo campo no cambia según su posición ni el resto de las cuarenta filas', () => {
    const nombres = ['OXXO 1234', 'SPEI 1234567', 'MERPAGO 123456', '7-Eleven', 'Super 24', 'CTA 0123456789'];
    for (const nombre of nombres) {
      const esperado = leer([fila(nombre)]).movimientos[0]!;
      const filas = Array.from({ length: 40 }, (_, i) => fila(i === 0 || i === 39 ? nombre : 'OTRO', i + 1));
      const saneadas = leer(filas).movimientos;
      expect(saneadas[0]!.comercio).toBe(esperado.comercio);
      expect(saneadas[39]!.comercio).toBe(esperado.comercio);
      expect(saneadas[0]!.comercioNormalizado).toBe(saneadas[39]!.comercioNormalizado);
    }
  });

  it.each([false, true])('tarjeta Luhn 8+8, entre filas=%s: se ocultan íntegramente ambos fragmentos', entreFilas => {
    const filas = [fila('PARTE 41111111')];
    if (entreFilas) filas.push(fila('PARTE 11111111', 2));
    else filas[0]!.comercioNormalizado = 'PARTE 11111111';
    const original = structuredClone(filas);
    const resultado = leer(filas);
    for (const m of resultado.movimientos) {
      expect(digitos(m.comercio)).toBe('');
      expect(digitos(m.comercioNormalizado)).toBe('');
    }
    expect(filas).toEqual(original);
    expect(filtrarLecturaMovimientos(resultado)).toEqual(resultado);
  });

  it('detecta un PAN Luhn 6+7 sin ocultar referencias cortas que no pasan Luhn', () => {
    const partida = leer([fila('PARTE 422222'), fila('PARTE 2222222', 2)]);
    expect(partida.movimientos.every(m => digitos(m.comercio) === '')).toBe(true);
    const referencias = leer([fila('REF 123456'), fila('REF 1234567', 2)]);
    expect(referencias.movimientos.map(m => m.comercio)).toEqual(['REF 123456', 'REF 1234567']);
  });

  it('una cuenta de diez dígitos conserva solo cuatro y normalizado mantiene los mismos dígitos', () => {
    const resultado = leer([{ ...fila('CTA 0123456789'), comercioNormalizado: 'CUENTA MAL LEIDA 9999999999' }]);
    expect(resultado.movimientos[0]!.comercio).toBe('CTA ••••••6789');
    expect(digitos(resultado.movimientos[0]!.comercioNormalizado)).toBe('6789');
  });

  it('reconstruir el normalizado no descubre una tarjeta nueva en una segunda pasada', () => {
    const resultado = leer([{ ...fila('REF 1234568'), comercioNormalizado: 'REFERENCIA' }]);
    expect(filtrarLecturaMovimientos(resultado)).toEqual(resultado);
    expect(digitos(resultado.movimientos[0]!.comercioNormalizado)).toBe(digitos(resultado.movimientos[0]!.comercio));
  });
});
