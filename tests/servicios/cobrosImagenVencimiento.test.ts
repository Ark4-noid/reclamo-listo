import { afterEach, describe, expect, it } from 'vitest';
import { CorridaObsoleta, type TipoCaso } from '@/contracts';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';

const originales = (['cobro', 'defecto', 'vuelo', 'plazos'] as const).map(obtenerModuloTipo);
afterEach(() => originales.forEach(registrarModuloTipo));
const nuevo = (tipo: TipoCaso) => ({ tipo, pais: 'MX' as const, persona: null, relatoEscrito: 'Reclamo de demostración.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1, 2]) }, audio: null });

describe('EV-91: vencimiento desde el alta aunque la corrida no cierre', () => {
  it.each(['memoria', 'redis'] as const)('%s: abandonada o función caída, con y sin idempotencia', async variante => {
    for (const iniciar of [false, true]) for (const idempotente of [false, true]) {
      let ms = Date.parse('2026-12-12T15:00:00Z');
      const ahora = () => new Date(ms);
      const almacen = crearAlmacenMemoria(ahora);
      const repo = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora }) : crearRepositorioMemoria({ ahora });
      const opciones = idempotente ? { claveIdempotencia: 'imagen-abandonada-0000000000' } : undefined;
      const caso = await repo.crear(nuevo('cobro'), opciones);
      if (variante === 'redis') expect(almacen.restante(`caso:${caso.id}:boleta`)).toBe(3600_000);
      if (iniciar) {
        const corrida = await repo.iniciarCorrida(caso.id);
        if (corrida.resultado !== 'iniciada') throw new Error('No inició');
        ms += 151_000;
        await expect(repo.cerrarCorrida(caso.id, corrida.runId, { estado: 'error',
          error: { codigo: 'ERROR_INTERNO', mensaje: 'Fallo', agente: null } })).rejects.toBeInstanceOf(CorridaObsoleta);
      }
      ms = Date.parse(caso.creadoEn) + 3600_000 - 1;
      expect(await repo.leerBoleta(caso.id)).not.toBeNull();
      if (idempotente) expect((await repo.crear(nuevo('cobro'), opciones)).id).toBe(caso.id);
      ms++;
      expect(await repo.leerBoleta(caso.id)).toBeNull();
      expect(await repo.leer(caso.id)).not.toBeNull();
      if (variante === 'redis') {
        expect(await almacen.get(`caso:${caso.id}:boleta`)).toBeNull();
        expect(almacen.restante(`caso:${caso.id}`)).toBeGreaterThan(12 * 86400_000);
      }
    }
  });

  it.each(['memoria', 'redis'] as const)('%s: defecto, vuelo y plazos conservan su política; false se aplica a cualquier módulo', async variante => {
    for (const tipo of ['defecto', 'vuelo', 'plazos'] as const) {
      let ms = Date.parse('2026-12-12T15:00:00Z');
      const ahora = () => new Date(ms);
      const almacen = crearAlmacenMemoria(ahora);
      const repo = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora }) : crearRepositorioMemoria({ ahora });
      const caso = await repo.crear(nuevo(tipo), { claveIdempotencia: `default-imagen-${tipo}-0000000000` });
      if (variante === 'redis') expect(almacen.restante(`caso:${caso.id}:boleta`)).toBe(14 * 86400_000);
      ms += 3600_000;
      expect(await repo.leerBoleta(caso.id)).not.toBeNull();
      registrarModuloTipo({ ...obtenerModuloTipo(tipo), conservaImagen: false });
      const privado = await repo.crear(nuevo(tipo));
      ms += 3600_000;
      expect(await repo.leerBoleta(privado.id)).toBeNull();
      expect(await repo.leerBoleta(caso.id)).not.toBeNull();
    }
  });
});
