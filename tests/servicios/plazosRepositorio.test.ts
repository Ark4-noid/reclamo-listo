import { describe, expect, it } from 'vitest';
import { AgregadoPlazos, type RepositorioCasos } from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioIndiceCorreo, huellaCorreo } from '@/services/indiceCorreo';
import { venceAgregadoPlazos } from '@/services/plazos/repositorio';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const PEPPER = 'pepper-ficticio-'.repeat(3);
const ID = 'p'.repeat(21);
function agregado(id = ID): AgregadoPlazos {
  const c = casoV2Ejemplo('plazos');
  return { id, pais: 'MX', tienda: 'Tienda Demo', producto: 'Pantalla', monto: 1000, moneda: 'MXN',
    fechaCompra: '2026-12-10', fechaEntrega: null,
    plazos: c.plazos.map(p => ({ ...p, vence: '2027-03-10' })), correo: 'persona@example.com',
    cambiosCorreo: 0, avisos: {}, venceEn: new Date(T0 + 1000).toISOString(), actualizadoEn: new Date(T0).toISOString() };
}

describe.each(['memoria', 'redis'])('R8 agregado durable (%s)', variante => {
  it('guarda solo los campos declarados, índice real y vencimiento a siete días del último plazo', async () => {
    let reloj = T0;
    const ahora = () => new Date(reloj);
    const almacen = crearAlmacenMemoria(ahora);
    const indiceCorreo = crearRepositorioIndiceCorreo(almacen, { ahora, pepper: PEPPER });
    const repo: RepositorioCasos = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora, indiceCorreo })
      : crearRepositorioMemoria({ ahora, indiceCorreo });
    const entrada = agregado();
    const guardado = await repo.guardarPlazos({ ...entrada, foto: 'no persiste', relato: 'no persiste', carta: {} } as AgregadoPlazos, new Date(T0 + 1000));
    expect(guardado.venceEn).toBe('2027-03-17T23:59:59.999Z');
    expect(guardado).not.toHaveProperty('foto');
    expect(guardado).not.toHaveProperty('relato');
    expect(guardado).not.toHaveProperty('carta');
    expect(almacen.miembros(`persona:${huellaCorreo(entrada.correo!, PEPPER)}`)).toEqual([{ miembro: `plazos:${ID}`, puntaje: Date.parse(guardado.venceEn) }]);
    expect(await repo.plazosConAvisoHasta(new Date(T0 + 999), 10)).toEqual([]);
    expect(await repo.plazosConAvisoHasta(new Date(T0 + 1000), 10)).toEqual([ID]);
    // La foto y el caso duran 14 días; este agregado no depende de ninguno de los dos.
    reloj += 20 * 86400_000;
    expect(await repo.leer(ID)).toBeNull();
    expect(await repo.leerPlazos(ID)).toEqual(guardado);
    const reservas = await Promise.all(Array.from({ length: 12 }, () => repo.reservarAvisoPlazo(ID, 'garantia:2027-03-10')));
    expect(reservas.filter(Boolean)).toHaveLength(1);
    reloj = Date.parse(guardado.venceEn);
    expect(await repo.leerPlazos(ID)).toBeNull();
    expect(await repo.reservarAvisoPlazo(ID, 'otro')).toBe(false);
    expect(await repo.plazosConAvisoHasta(new Date(reloj), 10)).toEqual([]);
  });

  it('reprogramar con null quita la agenda, conserva lecturas puras y valida límites', async () => {
    const ahora = () => new Date(T0);
    const almacen = crearAlmacenMemoria(ahora);
    const repo = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora }) : crearRepositorioMemoria({ ahora });
    await repo.guardarPlazos(agregado(), new Date(T0));
    await repo.guardarPlazos(agregado(), null);
    expect(await repo.plazosConAvisoHasta(new Date(T0), 10)).toEqual([]);
    const crudo = await almacen.get(`plazos:${ID}`);
    await repo.leerPlazos(ID);
    expect(await almacen.get(`plazos:${ID}`)).toBe(crudo);
    await expect(repo.plazosConAvisoHasta(new Date(), 0)).rejects.toThrow();
    await expect(repo.reservarAvisoPlazo(ID, '../otro')).rejects.toThrow();
    expect(() => venceAgregadoPlazos([])).toThrow();
  });
});
