import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RegistroAccion, type CargaAccion } from '@/contracts';
import { crearTokenAccion, firmarAccion, inspeccionarAccion, verificarAccion } from '@/lib/accion';
import { ErrorDeEntorno } from '@/lib/env';

const SECRETO = 'secreto-ficticio-de-pruebas-'.repeat(2);
const AHORA = new Date('2026-12-12T15:00:00.000Z');
const EXP = Math.floor(AHORA.getTime() / 1000) + 60;
const DATOS = { t: 'caso', id: 'a'.repeat(21), a: 'resuelto', exp: EXP } as const;

const firmaManual = (json: unknown) => {
  const contenido = Buffer.from(JSON.stringify(json)).toString('base64url');
  return `${contenido}.${createHmac('sha256', SECRETO).update(contenido).digest('base64url')}`;
};

describe('R1: firma y verificación de acciones', () => {
  it('genera 16 bytes aleatorios, 22 caracteres y una carga sin datos personales', () => {
    const token = crearTokenAccion(DATOS, SECRETO);
    const carga = verificarAccion(token, SECRETO, AHORA);
    expect(token.length).toBeLessThan(300);
    expect(carga).toMatchObject({ ...DATOS, v: 1 });
    expect(carga.jti).toHaveLength(22);
    expect(Buffer.from(carga.jti, 'base64url')).toHaveLength(16);
    expect(Object.keys(carga).sort()).toEqual(['a', 'exp', 'id', 'jti', 't', 'v']);
    expect(crearTokenAccion(DATOS, SECRETO)).not.toBe(token);
    expect(firmarAccion(carga, SECRETO)).toBe(token);
  });

  it('rechaza una firma cambiada y la rotación invalida los tokens anteriores', () => {
    const token = crearTokenAccion(DATOS, SECRETO);
    const [contenido, firma] = token.split('.');
    const alterada = `${contenido}.${firma![0] === 'A' ? 'B' : 'A'}${firma!.slice(1)}`;
    expect(inspeccionarAccion(alterada, SECRETO, AHORA)).toEqual({ estado: 'invalido' });
    expect(inspeccionarAccion(token, 'otra-clave-ficticia-'.repeat(3), AHORA)).toEqual({ estado: 'invalido' });
  });

  it.each(['', 'a.b.c', 'a.a', 'a.'.repeat(500), 'abc.@@@@'])('rechaza formato inválido sin devolver carga (%s)', token => {
    expect(inspeccionarAccion(token, SECRETO, AHORA)).toEqual({ estado: 'invalido' });
    expect(() => verificarAccion(token, SECRETO, AHORA)).toThrow();
  });

  it('vencimiento exacto: la página conoce el id firmado, pero el POST no recibe una carga válida', () => {
    const token = crearTokenAccion({ ...DATOS, exp: Math.floor(AHORA.getTime() / 1000) }, SECRETO);
    expect(inspeccionarAccion(token, SECRETO, AHORA)).toMatchObject({ estado: 'vencido', carga: { id: DATOS.id } });
    expect(() => verificarAccion(token, SECRETO, AHORA)).toThrow(expect.objectContaining({ codigo: 'TOKEN_VENCIDO' }));
    const alterado = `${token.slice(0, -2)}AA`;
    expect(inspeccionarAccion(alterado, SECRETO, AHORA)).toEqual({ estado: 'invalido' });
    expect(inspeccionarAccion(crearTokenAccion({ ...DATOS, exp: Math.floor(AHORA.getTime() / 1000) + 1 }, SECRETO), SECRETO, AHORA).estado).toBe('valido');
  });

  it('incluso con firma correcta rechaza versión, par de acciones, jti y campos extra inválidos', () => {
    const carga = verificarAccion(crearTokenAccion(DATOS, SECRETO), SECRETO, AHORA);
    for (const alterada of [
      { ...carga, v: 2 }, { ...carga, a: 'cancelar' }, { ...carga, t: 'suscripcion' },
      { ...carga, jti: 'a'.repeat(21) }, { ...carga, jti: 'a'.repeat(23) },
      { ...carga, jti: 'a'.repeat(22) }, { ...carga, correo: 'a@b.mx' },
    ]) expect(inspeccionarAccion(firmaManual(alterada), SECRETO, AHORA)).toEqual({ estado: 'invalido' });
    expect(() => firmarAccion({ ...carga, a: 'mantener' } as CargaAccion, SECRETO)).toThrow();
  });

  it('no acepta padding ni UTF-8 inválido aunque la firma sea correcta', () => {
    const token = crearTokenAccion(DATOS, SECRETO);
    expect(inspeccionarAccion(`${token}=`, SECRETO, AHORA)).toEqual({ estado: 'invalido' });
    const bytes = Buffer.from([0xc0, 0xaf]).toString('base64url');
    const firma = createHmac('sha256', SECRETO).update(bytes).digest('base64url');
    expect(inspeccionarAccion(`${bytes}.${firma}`, SECRETO, AHORA)).toEqual({ estado: 'invalido' });
  });

  it('sin secreto o con secreto corto falla configuración, sin clave de reserva', () => {
    expect(() => crearTokenAccion(DATOS, '')).toThrow(ErrorDeEntorno);
    expect(() => verificarAccion('a.b', 'corto', AHORA)).toThrow(ErrorDeEntorno);
    expect(() => inspeccionarAccion('a.b', undefined as never, AHORA)).toThrow(ErrorDeEntorno);
    expect(() => crearTokenAccion({ ...DATOS, id: 'a'.repeat(500) }, SECRETO)).toThrow();
  });

  it('el registro pendiente no es un resultado terminado', () => {
    expect(RegistroAccion.parse({ estado: 'pendiente', opcion: 'cancelar', desde: AHORA.getTime() })).toEqual({ estado: 'pendiente', opcion: 'cancelar', desde: AHORA.getTime() });
    expect(RegistroAccion.safeParse({ estado: 'hecho', opcion: 'cancelar' }).success).toBe(false);
    expect(RegistroAccion.parse({ estado: 'hecho', opcion: 'cancelar', destino: '/suscripcion/id' }).estado).toBe('hecho');
    expect(RegistroAccion.safeParse({ estado: 'pendiente', opcion: 'cancelar', desde: AHORA.getTime(), destino: '/suscripcion/id' }).success).toBe(false);
  });

  it('acota el identificador y la vida máxima al firmar, con reloj explícito', () => {
    const carga = verificarAccion(crearTokenAccion(DATOS, SECRETO, AHORA), SECRETO, AHORA);
    expect(() => firmarAccion({ ...carga, id: 'a:b/../c' }, SECRETO, AHORA)).toThrow();
    expect(() => firmarAccion({ ...carga, exp: 0 }, SECRETO, AHORA)).toThrow();
    expect(() => firmarAccion({ ...carga, exp: Math.floor(AHORA.getTime() / 1000) + 60 * 86400 + 1 }, SECRETO, AHORA)).toThrow();
    expect(firmarAccion({ ...carga, exp: Math.floor(AHORA.getTime() / 1000) + 60 * 86400 }, SECRETO, AHORA)).toBeTruthy();
  });
});
