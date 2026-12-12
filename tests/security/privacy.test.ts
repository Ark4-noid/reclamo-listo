import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorReclamo, type ServiciosSuscripcion } from '@/contracts';
import { CANAL_CANCELACION, crearCorreoConsola, crearRepositorioSuscripcionesMemoria } from '@/fakes';
import { lecturaEjemplo } from '@/fakes/suscripcionEjemplo';
import { manejar } from '@/lib/http';
import { crearOrquestadorSuscripcion } from '@/orchestrator/suscripcion/orquestador';

const PRIVATE = 'SYNTHETIC_PRIVATE_PROVIDER_BODY';
const providerError = () => Object.assign(new Error(PRIVATE), {
  name: 'AI_APICallError', statusCode: 503, requestBody: PRIVATE, responseBody: PRIVATE,
});

afterEach(() => vi.restoreAllMocks());

describe('private error data stays out of diagnostics', () => {
  it.each(['domain', 'unexpected', 'non-error'])('redacts %s API errors while preserving generic responses', async kind => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = kind === 'domain' ? new ErrorReclamo('CORREO_FALLO', { causa: providerError() })
      : kind === 'unexpected' ? providerError() : PRIVATE;
    const response = await manejar({}, async () => { throw error; });
    expect(response.status).toBeGreaterThanOrEqual(500);
    expect(await response.text()).not.toContain(PRIVATE);
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain(PRIVATE);
    expect(log.mock.calls.flat().every(value => typeof value === 'string')).toBe(true);
    if (kind !== 'non-error') expect(JSON.stringify(log.mock.calls)).toContain('http=503');
  });

  it.each(['reader', 'detective', 'event', 'close'])('redacts %s failures in subscription orchestration', async stage => {
    const now = () => new Date('2026-12-12T15:00:00Z');
    const memory = crearRepositorioSuscripcionesMemoria({ ahora: now });
    const { id } = await memory.crear({ persona: null, captura: { mime: 'image/png', bytes: new Uint8Array([1]) } });
    const start = await memory.iniciarCorrida(id);
    if (start.resultado !== 'iniciada') throw new Error('Synthetic run did not start');
    const fail = async () => { throw providerError(); };
    const subscriptions = {
      ...memory,
      ...(stage === 'event' ? { agregarEvento: fail } : {}),
      ...(stage === 'close' ? { cerrarCorrida: fail } : {}),
    };
    const deps: ServiciosSuscripcion = {
      suscripciones: subscriptions,
      correo: crearCorreoConsola({ buzonDemo: 'audit@example.com', permitidos: [], silencioso: true }),
      limites: { permitir: async () => true } as ServiciosSuscripcion['limites'], ahora: now,
    };
    const lines: string[] = [];
    const run = crearOrquestadorSuscripcion(() => ({
      lector: stage === 'reader' ? fail : async () => lecturaEjemplo('2026-12-12'),
      detective: stage === 'detective' ? fail : async () => CANAL_CANCELACION,
    }), { puedeRecibirAviso: () => false, registrar: line => lines.push(line) });
    await run(id, start.runId, deps, {}).catch(() => undefined);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join('\n')).not.toContain(PRIVATE);
    expect(lines.join('\n')).toContain('http=503');
  });
});
