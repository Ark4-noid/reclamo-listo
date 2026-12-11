import { describe, expect, it } from 'vitest';
import { APICallError } from 'ai';
import { ErrorAgente } from '@/contracts';
import { diagnosticoError } from '@/orchestrator/diagnosticoError';

const PRIVADO = 'Tarjeta SECRETO_NUMERO, titular SECRETO_PERSONA, saldo SECRETO_SALDO';
const ID = 'req_011CZgRKP9aBcDeFgHiJkLmN';
describe('diagnóstico seguro de errores', () => {
  it('extrae metadatos del proveedor real, incluidos en una causa, sin serializar el contenido', () => {
    const proveedor = new APICallError({ message: PRIVADO, url: 'https://proveedor.test', requestBodyValues: { prompt: PRIVADO },
      statusCode: 429, responseBody: PRIVADO, responseHeaders: { 'request-id': ID, 'x-private': PRIVADO } });
    const error = new ErrorAgente('TRANSCRIPCION_FALLO', { seRecupera: false, agente: 'escucha', causa: proveedor });
    const log = diagnosticoError(error);
    expect(log).toBe(`clase=ErrorAgente causa=AI_APICallError http=429 peticion=${ID}`);
    expect(log).not.toContain('SECRETO');
  });

  it.each(['request-id', 'x-request-id'] as const)('admite identificador por cabecera %s y status numérico', campo => {
    const e = Object.assign(new TypeError(PRIVADO), { status: 503,
      responseHeaders: { [campo]: ID } });
    expect(diagnosticoError(e)).toBe(`clase=TypeError http=503 peticion=${ID}`);
  });

  it.each(['Tarjeta4111111111111111', 'JuanaPerezRut123456785', 'JuanaPerez', 'ProviderError'])('omite la clase no conocida %s', name => {
    expect(diagnosticoError({ name })).toBe('clase=Error');
  });

  it.each(['Error', 'TypeError', 'RangeError', 'AbortError', 'TimeoutError', 'TranscripcionProveedorError', 'AI_APICallError'])('conserva la clase conocida %s', name => {
    expect(diagnosticoError({ name })).toBe(`clase=${name}`);
  });

  it.each(['4111111111111111', ID])('ignora requestId directo incluso con forma válida: %s', requestId => {
    expect(diagnosticoError({ name: 'Error', requestId })).toBe('clase=Error');
  });

  it('ni siquiera consulta el getter requestId de un error arbitrario', () => {
    expect(diagnosticoError({ name: 'Error', get requestId() { throw new Error(PRIVADO); },
      responseHeaders: { 'request-id': ID } })).toBe(`clase=Error peticion=${ID}`);
  });

  it.each(['4111111111111111', 'Juana-Perez-saldo-12345', 'req_4111111111111111abcdefgh',
    `req_${'a'.repeat(61)}`, 'req_abcd', '00000000-abcd-abcd-abcd-abcdefabcdef'])('omite la cabecera no segura %s', id => {
    for (const campo of ['request-id', 'x-request-id']) {
      expect(diagnosticoError({ name: 'Error', responseHeaders: { [campo]: id } })).toBe('clase=Error');
    }
  });

  it.each(['a1b2c3d4-e5f6-47a8-9b0c-d1e2f3a4b5c6', `req_${'a'.repeat(60)}`, 'req_1234567abcdefghijklmno'])('conserva una forma conocida con límite válido: %s', id => {
    expect(diagnosticoError({ name: 'Error', responseHeaders: { 'request-id': id } })).toBe(`clase=Error peticion=${id}`);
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
