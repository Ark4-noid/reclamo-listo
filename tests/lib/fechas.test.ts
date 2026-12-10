import { describe, expect, it } from 'vitest';
import {
  diasEntre, fechaCorta, fechaLarga, hoyEn, monto, montoConMoneda, sumarDias, sumarDiasHabiles, sumarMeses,
} from '@/lib/fechas';
import { leerEnv } from '@/lib/env';
import { PAISES_ACTIVOS } from '@/lib/paises';

describe('fechas', () => {
  it('días hábiles cruzando fin de semana', () => {
    expect(sumarDiasHabiles('2026-12-12', 5)).toBe('2026-12-18'); // sábado → viernes siguiente (caso de demo)
    expect(sumarDiasHabiles('2026-12-10', 5)).toBe('2026-12-17'); // jueves → jueves
    expect(sumarDiasHabiles('2026-12-11', 1)).toBe('2026-12-14'); // viernes → lunes
    expect(sumarDiasHabiles('2026-12-13', 1)).toBe('2026-12-14'); // domingo → lunes
    expect(sumarDiasHabiles('2026-12-28', 5)).toBe('2027-01-04'); // cruza el año
    expect(sumarDiasHabiles('2026-12-10', 0)).toBe('2026-12-10');
  });

  it('+2 meses', () => {
    expect(sumarMeses('2026-11-23', 2)).toBe('2027-01-23'); // caso de demo
    expect(sumarMeses('2026-10-02', 6)).toBe('2027-04-02'); // caso de Chile
  });

  it('fin de mes', () => {
    expect(sumarMeses('2026-12-31', 2)).toBe('2027-02-28');
    expect(sumarMeses('2027-12-31', 2)).toBe('2028-02-29'); // bisiesto
    expect(sumarMeses('2026-08-31', 1)).toBe('2026-09-30');
    expect(sumarMeses('2026-01-31', -2)).toBe('2025-11-30');
  });

  it('días entre fechas', () => {
    expect(diasEntre('2026-12-12', '2027-01-23')).toBe(42); // «Quedan 42 días»
    expect(diasEntre('2027-01-23', '2026-12-12')).toBe(-42);
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('formato largo y corto', () => {
    expect(fechaLarga('2026-11-21')).toBe('21 de noviembre de 2026');
    expect(fechaLarga('2027-01-03')).toBe('3 de enero de 2027');
    expect(fechaCorta('2026-11-21')).toBe('21 nov 2026');
    expect(() => fechaLarga('21/11/2026')).toThrow();
  });

  it('montos con el formato del país', () => {
    expect(monto(8999, 'MXN')).toBe('$8,999.00');
    expect(monto(1234567.5, 'MXN')).toBe('$1,234,567.50');
    expect(monto(59990, 'CLP')).toBe('$59.990');
    expect(monto(999, 'CLP')).toBe('$999');
    expect(montoConMoneda(8999, 'MXN')).toBe('$8,999.00 MXN');
  });

  it('hoy en la zona del país', () => {
    expect(hoyEn('MX', new Date('2026-12-12T03:00:00Z'))).toBe('2026-12-11');
    expect(hoyEn('MX', new Date('2026-12-12T15:00:00Z'))).toBe('2026-12-12');
  });
});

describe('entorno y países', () => {
  it('México es el único país activo', () => {
    expect(PAISES_ACTIVOS).toEqual(['MX']);
  });

  it('con USE_FAKES=1 no exige claves', () => {
    const env = leerEnv({ USE_FAKES: '1' });
    expect(env).toMatchObject({ USE_FAKES: true, MODEL_MAIN: 'claude-sonnet-5-5', MODEL_FAST: 'claude-haiku-5-5', DAILY_CASE_LIMIT: 150 });
  });

  it('sin USE_FAKES, dice qué variables faltan', () => {
    expect(() => leerEnv({})).toThrow(/ANTHROPIC_API_KEY.*NEXT_PUBLIC_BASE_URL/s);
  });

  it('EMAIL_MODE distinto de demo no arranca', () => {
    const completo = {
      ANTHROPIC_API_KEY: 'a', ELEVENLABS_API_KEY: 'b', RESEND_API_KEY: 'c', KV_REST_API_URL: 'https://kv.test',
      KV_REST_API_TOKEN: 'd', EMAIL_FROM: 'Reclamo Listo <onboarding@resend.dev>', EMAIL_MODE: 'demo',
      DEMO_INBOX: 'Buzon@Example.com', NEXT_PUBLIC_BASE_URL: 'https://reclamo.test/', ALLOWED_RECIPIENTS: 'a@b.mx, C@D.mx',
      FOLLOWUP_SECONDS: '60',
    };
    expect(leerEnv(completo)).toMatchObject({
      DEMO_INBOX: 'buzon@example.com', NEXT_PUBLIC_BASE_URL: 'https://reclamo.test',
      ALLOWED_RECIPIENTS: ['a@b.mx', 'c@d.mx'], FOLLOWUP_SECONDS: 60,
    });
    expect(() => leerEnv({ ...completo, EMAIL_MODE: 'real' })).toThrow(/EMAIL_MODE/);
  });
});
