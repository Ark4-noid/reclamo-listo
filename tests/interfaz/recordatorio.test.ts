import { describe, expect, it } from 'vitest';
import { fechaRecordatorio, leerSeguimientoPrevisto } from '@/components/recordatorio';

describe('leerSeguimientoPrevisto', () => {
  it('toma la fecha cuando el servidor la entrega', () => {
    expect(leerSeguimientoPrevisto({ seguimientoPrevisto: '2026-12-10T20:30:00.000Z' })).toBe('2026-12-10T20:30:00.000Z');
  });

  it('sin el campo, con null o con algo que no es una fecha, devuelve null', () => {
    expect(leerSeguimientoPrevisto({})).toBeNull();
    expect(leerSeguimientoPrevisto({ seguimientoPrevisto: null })).toBeNull();
    expect(leerSeguimientoPrevisto({ seguimientoPrevisto: 'pronto' })).toBeNull();
    expect(leerSeguimientoPrevisto({ seguimientoPrevisto: 5 })).toBeNull();
    expect(leerSeguimientoPrevisto(null)).toBeNull();
  });
});

describe('fechaRecordatorio', () => {
  // Jueves 10 de diciembre de 2026, mediodía en Ciudad de México.
  const ahora = new Date('2026-12-10T18:00:00.000Z');

  it('con la fecha del servidor, anuncia ese día aunque sea hoy', () => {
    expect(fechaRecordatorio('MX', '2026-12-10T18:00:45.000Z', ahora)).toBe('2026-12-10');
  });

  it('toma el día según la hora del país, no la del navegador', () => {
    // Las 03:00 UTC del 18 todavía son el 17 en Ciudad de México.
    expect(fechaRecordatorio('MX', '2026-12-18T03:00:00.000Z', ahora)).toBe('2026-12-17');
  });

  it('sin fecha del servidor, cuenta cinco días hábiles desde hoy', () => {
    expect(fechaRecordatorio('MX', null, ahora)).toBe('2026-12-17');
  });
});
