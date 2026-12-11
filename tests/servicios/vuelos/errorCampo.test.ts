// ErrorApi expone `campo` de DATOS_INVALIDOS (PR #83) sin cambiar a quienes no lo leen.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi, pedir } from '@/components/clienteApi';

afterEach(() => { vi.unstubAllGlobals(); });

function responder(status: number, cuerpo: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })));
}

async function fallo(): Promise<ErrorApi> {
  try {
    await pedir('/api/casos/x/datos', { method: 'POST' });
  } catch (e) {
    if (e instanceof ErrorApi) return e;
    throw e;
  }
  throw new Error('No falló');
}

describe('ErrorApi.campo', () => {
  it('trae el nombre del campo que falló', async () => {
    responder(400, { error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el dato indicado.', campo: 'fechaVuelo' } });
    const e = await fallo();
    expect(e).toMatchObject({ codigo: 'DATOS_INVALIDOS', http: 400, campo: 'fechaVuelo', message: 'Revisa el dato indicado.' });
  });

  it('sin campo queda indefinido y el resto no cambia', async () => {
    responder(409, { error: { codigo: 'CORRIDA_EN_CURSO', mensaje: 'Ya estamos trabajando.' } });
    const e = await fallo();
    expect(e.campo).toBeUndefined();
    expect(e).toMatchObject({ codigo: 'CORRIDA_EN_CURSO', http: 409 });
  });

  it('un campo que no es un nombre (por ejemplo, un valor) se descarta', async () => {
    responder(400, { error: { codigo: 'DATOS_INVALIDOS', mensaje: 'x', campo: '1,000,001 pesos' } });
    expect((await fallo()).campo).toBeUndefined();
  });
});
