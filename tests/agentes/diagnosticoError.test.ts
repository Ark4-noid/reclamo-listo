import { describe, expect, it } from 'vitest';
import { APICallError } from 'ai';
import { ErrorAgente } from '@/contracts';
import { diagnosticoError } from '@/orchestrator/diagnosticoError';

const PRIVADO = 'Tarjeta SECRETO_NUMERO, titular SECRETO_PERSONA, saldo SECRETO_SALDO';
describe('diagnóstico seguro de errores', () => {
  it('extrae metadatos del proveedor real, incluidos en una causa, sin serializar el contenido', () => {
    const proveedor = new APICallError({ message: PRIVADO, url: 'https://proveedor.test', requestBodyValues: { prompt: PRIVADO },
      statusCode: 429, responseBody: PRIVADO, responseHeaders: { 'request-id': 'req_abc-123', 'x-private': PRIVADO } });
    const error = new ErrorAgente('TRANSCRIPCION_FALLO', { seRecupera: false, agente: 'escucha', causa: proveedor });
    const log = diagnosticoError(error);
    expect(log).toBe('clase=ErrorAgente causa=AI_APICallError http=429 peticion=req_abc-123');
    expect(log).not.toContain('SECRETO');
  });

  it.each(['requestId', 'x-request-id'] as const)('admite identificador por %s y status numérico', campo => {
    const e = Object.assign(new TypeError(PRIVADO), { status: 503,
      ...(campo === 'requestId' ? { requestId: 'req_xyz-456' } : { responseHeaders: { [campo]: 'req_xyz-456' } }) });
    expect(diagnosticoError(e)).toBe('clase=TypeError http=503 peticion=req_xyz-456');
  });

  it('descarta metadatos malformados y no lee cuerpos ni stack ni mensaje', () => {
    const e = { name: PRIVADO, statusCode: PRIVADO, requestId: PRIVADO,
      get message() { throw new Error('No leer mensaje'); }, get stack() { throw new Error('No leer stack'); },
      get responseBody() { throw new Error('No leer cuerpo'); } };
    expect(diagnosticoError(e)).toBe('clase=Error');
  });

  it('acota causas cíclicas, causas largas y valores no Error', () => {
    const circular = new Error(PRIVADO); circular.cause = circular;
    expect(diagnosticoError(circular)).toBe('clase=Error');
    let cadena: Error = new Error(PRIVADO);
    for (let i = 0; i < 10; i++) cadena = new Error(PRIVADO, { cause: cadena });
    expect(diagnosticoError(cadena).split(' ')).toHaveLength(4);
    expect(diagnosticoError(PRIVADO)).toBe('clase=Error');
    expect(diagnosticoError({ get name() { throw new Error(PRIVADO); } })).toBe('clase=Error');
  });
});
