import { describe, expect, it, vi } from 'vitest';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioIndiceCorreo, huellaCorreo } from '@/services/indiceCorreo';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const PEPPER = 'x'.repeat(32);
const ID = 'a'.repeat(21);

describe('R4: alta en el conjunto ordenado', () => {
  it('normaliza el correo y nunca lo incluye en la clave o el miembro', async () => {
    const almacen = crearAlmacenMemoria(() => new Date(T0));
    const repo = crearRepositorioIndiceCorreo(almacen, { pepper: PEPPER, ahora: () => new Date(T0) });
    const vence = T0 + 86_400_000;
    await repo.registrar({ tipo: 'caso', id: ID, correo: ' Mariana@Example.com ', venceEn: new Date(vence).toISOString() });
    const clave = `persona:${huellaCorreo('mariana@example.com', PEPPER)}`;
    expect(almacen.claves()).toEqual([clave]);
    expect(clave).not.toContain('mariana');
    expect(almacen.miembros(clave)).toEqual([{ miembro: `caso:${ID}`, puntaje: vence }]);
    expect(almacen.restante(clave)).toBe(86_400_000);
  });

  it('altas concurrentes no se pisan y el TTL sigue al miembro más duradero', async () => {
    const almacen = crearAlmacenMemoria(() => new Date(T0));
    const repo = crearRepositorioIndiceCorreo(almacen, { pepper: PEPPER, ahora: () => new Date(T0) });
    const alta = { id: ID, correo: 'mariana@example.com' };
    await Promise.all([
      repo.registrar({ ...alta, tipo: 'caso', venceEn: new Date(T0 + 2000).toISOString() }),
      repo.registrar({ ...alta, tipo: 'suscripcion', venceEn: new Date(T0 + 4000).toISOString() }),
      repo.registrar({ ...alta, tipo: 'plazos', venceEn: new Date(T0 + 8000).toISOString() }),
    ]);
    const clave = almacen.claves()[0]!;
    expect(almacen.miembros(clave)).toHaveLength(3);
    expect(almacen.restante(clave)).toBe(8000);
    await repo.registrar({ ...alta, tipo: 'caso', venceEn: new Date(T0 + 1000).toISOString() });
    expect(almacen.miembros(clave)).toHaveLength(3);
    expect(almacen.restante(clave)).toBe(8000);
  });

  it('una renovación purga vencidos y nunca resucita miembros pasados', async () => {
    let ms = T0;
    const almacen = crearAlmacenMemoria(() => new Date(ms));
    const repo = crearRepositorioIndiceCorreo(almacen, { pepper: PEPPER, ahora: () => new Date(ms) });
    const alta = { id: ID, correo: 'mariana@example.com' };
    await repo.registrar({ ...alta, tipo: 'caso', venceEn: new Date(T0 + 1000).toISOString() });
    await repo.registrar({ ...alta, tipo: 'suscripcion', venceEn: new Date(T0 + 8000).toISOString() });
    ms += 2000;
    await repo.registrar({ ...alta, tipo: 'caso', venceEn: new Date(T0 + 1000).toISOString() });
    expect(almacen.miembros(almacen.claves()[0]!)).toEqual([{ miembro: `suscripcion:${ID}`, puntaje: T0 + 8000 }]);
    ms = T0 + 8000;
    expect(almacen.claves()).toEqual([]);
  });

  it('sin pepper no hace ninguna llamada al almacén; un pepper corto se rechaza', async () => {
    const almacen = crearAlmacenMemoria();
    const ejecutar = vi.spyOn(almacen, 'ejecutar');
    const repo = crearRepositorioIndiceCorreo(almacen);
    await repo.registrar({ tipo: 'caso', id: ID, correo: 'mariana@example.com', venceEn: new Date(T0).toISOString() });
    expect(ejecutar).not.toHaveBeenCalled();
    expect(() => crearRepositorioIndiceCorreo(almacen, { pepper: 'corto' })).toThrow();
  });
});
