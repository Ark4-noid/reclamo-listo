import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { register } from '@/instrumentation';
import { ErrorDeEntorno, obtenerEnv, reiniciarEnv } from '@/lib/env';

const COMPLETO: Record<string, string> = {
  ANTHROPIC_API_KEY: 'clave-anthropic-secreta', ELEVENLABS_API_KEY: 'clave-eleven-secreta', RESEND_API_KEY: 'clave-resend-secreta',
  KV_REST_API_URL: 'https://kv.example.com', KV_REST_API_TOKEN: 'token-kv-secreto',
  EMAIL_FROM: 'Reclamo Listo <onboarding@resend.dev>', EMAIL_MODE: 'demo', DEMO_INBOX: 'buzon@example.com',
  NEXT_PUBLIC_BASE_URL: 'https://reclamo.example.com',
};
const NOMBRES = [...Object.keys(COMPLETO), 'USE_FAKES', 'NEXT_RUNTIME', 'NEXT_PHASE', 'ALLOWED_RECIPIENTS', 'FOLLOWUP_SECONDS'];

let original: Record<string, string | undefined>;
let registro: ReturnType<typeof vi.spyOn>;

function entorno(valores: Record<string, string>) {
  for (const nombre of NOMBRES) delete process.env[nombre];
  Object.assign(process.env, valores);
}

beforeEach(() => {
  original = Object.fromEntries(NOMBRES.map(n => [n, process.env[n]]));
  registro = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  reiniciarEnv();
});

afterEach(() => {
  for (const nombre of NOMBRES) {
    if (original[nombre] === undefined) delete process.env[nombre];
    else process.env[nombre] = original[nombre];
  }
  registro.mockRestore();
  reiniciarEnv();
});

describe('arranque del servidor (instrumentation.register)', () => {
  it('con todas las variables, arranca', async () => {
    entorno({ ...COMPLETO, NEXT_RUNTIME: 'nodejs' });
    await expect(register()).resolves.toBeUndefined();
    expect(obtenerEnv()).toMatchObject({ EMAIL_MODE: 'demo', USE_FAKES: false });
  });

  it('si faltan variables obligatorias no arranca y dice cuáles, sin mostrar valores', async () => {
    const { RESEND_API_KEY: _a, DEMO_INBOX: _b, ...incompleto } = COMPLETO;
    void _a; void _b;
    entorno({ ...incompleto, NEXT_RUNTIME: 'nodejs' });
    const error = await register().then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDeEntorno);
    expect((error as ErrorDeEntorno).variables.sort()).toEqual(['DEMO_INBOX', 'RESEND_API_KEY']);
    const salida = `${(error as Error).message} ${registro.mock.calls.flat().join(' ')}`;
    expect(salida).toContain('RESEND_API_KEY');
    expect(salida).toContain('DEMO_INBOX');
    for (const valor of Object.values(incompleto)) expect(salida).not.toContain(valor);
  });

  it('EMAIL_MODE distinto de demo no arranca y nombra la variable, no su valor', async () => {
    entorno({ ...COMPLETO, EMAIL_MODE: 'produccion-real', DEMO_INBOX: 'no-es-un-correo', NEXT_RUNTIME: 'nodejs' });
    const error = await register().then(() => null, (e: unknown) => e);
    expect((error as ErrorDeEntorno).variables.sort()).toEqual(['DEMO_INBOX', 'EMAIL_MODE']);
    const salida = `${(error as Error).message} ${registro.mock.calls.flat().join(' ')}`;
    expect(salida).not.toContain('produccion-real');
    expect(salida).not.toContain('no-es-un-correo');
  });

  it('con USE_FAKES=1 arranca sin claves', async () => {
    entorno({ USE_FAKES: '1', NEXT_RUNTIME: 'nodejs' });
    await expect(register()).resolves.toBeUndefined();
    expect(obtenerEnv().USE_FAKES).toBe(true);
  });

  it('no valida durante la compilación ni fuera del runtime de Node', async () => {
    entorno({ NEXT_RUNTIME: 'nodejs', NEXT_PHASE: 'phase-production-build' });
    await expect(register()).resolves.toBeUndefined();
    entorno({ NEXT_RUNTIME: 'edge' });
    await expect(register()).resolves.toBeUndefined();
  });
});
