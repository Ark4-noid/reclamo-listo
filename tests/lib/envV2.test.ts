import { describe, expect, it } from 'vitest';
import { cobrosActivos, entradaUnicaActiva, ErrorDeEntorno, leerEnv, plazosActivos, vuelosActivos } from '@/lib/env';

const REAL = {
  ANTHROPIC_API_KEY: 'falsa', ELEVENLABS_API_KEY: 'falsa', RESEND_API_KEY: 'falsa',
  KV_REST_API_URL: 'https://kv.example.com', KV_REST_API_TOKEN: 'falso',
  EMAIL_FROM: 'Reclamo Listo <onboarding@resend.dev>', EMAIL_MODE: 'demo', DEMO_INBOX: 'buzon@example.com',
  NEXT_PUBLIC_BASE_URL: 'https://reclamo.example.com',
};

describe('configuración v2', () => {
  it.each([{ USE_FAKES: '1' }, REAL])('todas las banderas están apagadas y los secretos son opcionales', fuente => {
    const e = leerEnv(fuente);
    expect([e.ENTRADA_UNICA, e.PLAZOS, e.VUELOS, e.COBROS, e.SUSCRIPCIONES]).toEqual([false, false, false, false, false]);
    expect(e.ACTION_TOKEN_SECRET).toBeUndefined();
    expect(e.CORREO_PEPPER).toBeUndefined();
    expect(e.CRON_SECRET).toBeUndefined();
    expect(e.PLAZOS_DEMO_SECONDS).toBeUndefined();
  });

  it.each(['1', 'true'])('enciende solo las banderas explícitas (%s)', valor => {
    const fuente = { ...REAL, ENTRADA_UNICA: valor, PLAZOS: valor, VUELOS: valor, COBROS: valor };
    expect([entradaUnicaActiva(fuente), plazosActivos(fuente), vuelosActivos(fuente), cobrosActivos(fuente)]).toEqual([true, true, true, true]);
    const e = leerEnv(fuente);
    expect([e.ENTRADA_UNICA, e.PLAZOS, e.VUELOS, e.COBROS]).toEqual([true, true, true, true]);
    expect(e.SUSCRIPCIONES).toBe(false);
  });

  it.each(['0', 'false', '', 'TRUE'])('no enciende con %s', valor => {
    const fuente = { ENTRADA_UNICA: valor, PLAZOS: valor, VUELOS: valor, COBROS: valor };
    expect([entradaUnicaActiva(fuente), plazosActivos(fuente), vuelosActivos(fuente), cobrosActivos(fuente)]).toEqual([false, false, false, false]);
  });

  it('los blancos se tratan como secretos ausentes', () => {
    expect(leerEnv({ ...REAL, ACTION_TOKEN_SECRET: ' ', CORREO_PEPPER: '', CRON_SECRET: '\t' })).toMatchObject({
      ACTION_TOKEN_SECRET: undefined, CORREO_PEPPER: undefined, CRON_SECRET: undefined,
    });
  });

  it('rechaza un secreto de acción corto sin imprimirlo; exige 32 caracteres (R9)', () => {
    const secreto = 'secreto-corto';
    try {
      leerEnv({ ...REAL, ACTION_TOKEN_SECRET: secreto });
      expect.fail('Debió rechazar el secreto corto');
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDeEntorno);
      expect((e as ErrorDeEntorno).variables).toEqual(['ACTION_TOKEN_SECRET']);
      expect((e as Error).message).not.toContain(secreto);
    }
    expect(() => leerEnv({ ...REAL, ACTION_TOKEN_SECRET: 'ñ'.repeat(16) })).toThrow(ErrorDeEntorno);
    expect(leerEnv({ ...REAL, ACTION_TOKEN_SECRET: 'ñ'.repeat(32) }).ACTION_TOKEN_SECRET).toHaveLength(32);
  });

  it('el adelanto de la demo exige segundos enteros positivos', () => {
    expect(leerEnv({ ...REAL, PLAZOS_DEMO_SECONDS: '30' }).PLAZOS_DEMO_SECONDS).toBe(30);
    for (const valor of ['0', '-1', '1.5', 'abc']) {
      expect(() => leerEnv({ ...REAL, PLAZOS_DEMO_SECONDS: valor })).toThrow(ErrorDeEntorno);
    }
  });
});
