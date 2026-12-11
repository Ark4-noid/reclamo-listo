import { describe, expect, it } from 'vitest';
import { ErrorDeEntorno, leerEnv } from '@/lib/env';

const SIN_RESEND: Record<string, string> = {
  ANTHROPIC_API_KEY: 'clave-anthropic-secreta', ELEVENLABS_API_KEY: 'clave-eleven-secreta',
  KV_REST_API_URL: 'https://kv.example.com', KV_REST_API_TOKEN: 'token-kv-secreto',
  EMAIL_MODE: 'demo', NEXT_PUBLIC_BASE_URL: 'https://reclamo.example.com',
};

function sin(fuente: Record<string, string>, ...nombres: string[]): Record<string, string> {
  return Object.fromEntries(Object.entries(fuente).filter(([nombre]) => !nombres.includes(nombre)));
}

function variables(fuente: Record<string, string>): string[] {
  try {
    leerEnv(fuente);
    return [];
  } catch (e) {
    if (e instanceof ErrorDeEntorno) return e.variables;
    throw e;
  }
}

describe('correo simulado (USE_FAKE_EMAIL=1)', () => {
  it('sin la bandera, las variables de Resend siguen siendo obligatorias', () => {
    expect(variables(SIN_RESEND).sort()).toEqual(['DEMO_INBOX', 'EMAIL_FROM', 'RESEND_API_KEY']);
  });

  it('con la bandera, arranca sin Resend y sigue exigiendo todo lo demás', () => {
    const env = leerEnv({ ...SIN_RESEND, USE_FAKE_EMAIL: '1' });
    expect(env).toMatchObject({ USE_FAKE_EMAIL: true, USE_FAKES: false, EMAIL_MODE: 'demo', DEMO_INBOX: 'buzon-demo@reclamolisto.test' });

    const sinClaves = sin(SIN_RESEND, 'ANTHROPIC_API_KEY', 'KV_REST_API_URL');
    expect(variables({ ...sinClaves, USE_FAKE_EMAIL: '1' }).sort()).toEqual(['ANTHROPIC_API_KEY', 'KV_REST_API_URL']);
  });

  it('con la bandera, EMAIL_MODE distinto de demo sigue sin arrancar', () => {
    expect(variables({ ...SIN_RESEND, USE_FAKE_EMAIL: '1', EMAIL_MODE: 'real' })).toEqual(['EMAIL_MODE']);
  });

  it('producción rechaza el correo simulado', () => {
    expect(variables({ ...SIN_RESEND, USE_FAKE_EMAIL: '1', VERCEL_ENV: 'production' })).toEqual(['USE_FAKE_EMAIL']);
  });
});

describe('dirección base en Vercel', () => {
  const sinUrl = sin({ ...SIN_RESEND, USE_FAKE_EMAIL: '1' }, 'NEXT_PUBLIC_BASE_URL');

  it('sin NEXT_PUBLIC_BASE_URL usa la dirección del despliegue', () => {
    expect(leerEnv({ ...sinUrl, VERCEL_ENV: 'preview', VERCEL_URL: 'reclamo-abc.vercel.app' }).NEXT_PUBLIC_BASE_URL)
      .toBe('https://reclamo-abc.vercel.app');
  });

  it('una dirección fijada a mano manda', () => {
    expect(leerEnv({ ...SIN_RESEND, USE_FAKE_EMAIL: '1', VERCEL_URL: 'reclamo-abc.vercel.app' }).NEXT_PUBLIC_BASE_URL)
      .toBe('https://reclamo.example.com');
  });

  it('fuera de Vercel y sin dirección, no arranca', () => {
    expect(variables(sinUrl)).toEqual(['NEXT_PUBLIC_BASE_URL']);
  });
});
