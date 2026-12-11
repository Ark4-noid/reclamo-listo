import { describe, expect, it } from 'vitest';
import { cuandoSeEnvio, horaEn } from '@/components/cuandoSeEnvio';

describe('cuandoSeEnvio', () => {
  it('da la hora del país del caso, no la del navegador', () => {
    // 04:15 UTC del 11 de diciembre son las 22:15 del 10 en Ciudad de México y la 01:15 del 11 en Santiago.
    const envio = new Date('2026-12-11T04:15:00.000Z');
    expect(horaEn('MX', envio)).toBe('22:15');
    expect(horaEn('CL', envio)).toBe('01:15');
  });

  it('la medianoche se escribe 00, no 24', () => {
    expect(horaEn('MX', new Date('2026-12-11T06:05:00.000Z'))).toBe('00:05');
  });

  it('dice «Hoy» si el envío fue el mismo día en el país del caso', () => {
    expect(cuandoSeEnvio('2026-12-11T04:15:00.000Z', 'MX', new Date('2026-12-11T05:30:00.000Z'))).toBe('Hoy, 22:15');
  });

  it('pasada la medianoche del país muestra la fecha del envío, la misma de la carta', () => {
    // En UTC sigue siendo el día 11; en México ya cambió del 10 al 11.
    expect(cuandoSeEnvio('2026-12-11T04:15:00.000Z', 'MX', new Date('2026-12-11T07:00:00.000Z'))).toBe('10 de diciembre, 22:15');
  });

  it('el mismo instante es «Hoy» o no según el país', () => {
    const ahora = new Date('2026-12-11T04:30:00.000Z'); // 22:30 del 10 en México, 01:30 del 11 en Santiago
    expect(cuandoSeEnvio('2026-12-11T02:00:00.000Z', 'MX', ahora)).toBe('Hoy, 20:00');
    expect(cuandoSeEnvio('2026-12-11T02:00:00.000Z', 'CL', ahora)).toBe('10 de diciembre, 23:00');
  });
});
