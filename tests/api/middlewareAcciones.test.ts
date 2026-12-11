import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { SECRETO } from '../servicios/acciones/banco';

const previo = { ...process.env };
afterEach(() => { process.env = { ...previo }; });

const pedir = (method: string) => middleware(new NextRequest('http://localhost:3000/a/un.token', { method }));

describe('middleware de /a/* (C6)', () => {
  it.each([undefined, '', 'corto-de-menos-de-32'])('R9: sin secreto válido (%s), HEAD, POST y OPTIONS dan 404; GET pasa a la página (que da 404)', secreto => {
    if (secreto === undefined) delete process.env.ACTION_TOKEN_SECRET; else process.env.ACTION_TOKEN_SECRET = secreto;
    for (const metodo of ['HEAD', 'POST', 'OPTIONS']) expect(pedir(metodo)?.status).toBe(404);
    expect(pedir('GET')).toBeUndefined();
  });

  it('con el secreto: HEAD 200 sin renderizar, otros métodos 405, GET pasa', () => {
    process.env.ACTION_TOKEN_SECRET = SECRETO;
    const head = pedir('HEAD');
    expect(head?.status).toBe(200);
    expect(head?.headers.get('cache-control')).toBe('no-store');
    for (const metodo of ['POST', 'OPTIONS', 'PUT']) expect(pedir(metodo)?.status).toBe(405);
    expect(pedir('GET')).toBeUndefined();
  });
});
