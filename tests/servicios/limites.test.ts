import { describe, expect, it } from 'vitest';
import { LIMITE_POR_HORA, crearAlmacenMemoria, crearLimitesRedis } from '@/services';

function preparar(limiteDiario = 150) {
  let ms = Date.parse('2026-12-12T15:10:00.000Z');
  const ahora = () => new Date(ms);
  const almacen = crearAlmacenMemoria(ahora);
  return {
    almacen,
    limites: crearLimitesRedis(almacen, { limiteDiario, ahora }),
    avanzar: (segundos: number) => { ms += segundos * 1000; },
  };
}

const veces = async (n: number, fn: () => Promise<boolean>): Promise<boolean[]> => {
  const r: boolean[] = [];
  for (let i = 0; i < n; i += 1) r.push(await fn());
  return r;
};

describe('límites por acción', () => {
  it('la creación número 21 de la misma IP en una hora se rechaza', async () => {
    const { limites } = preparar();
    expect(await veces(22, () => limites.permitir('201.0.0.1', 'crear'))).toEqual([...Array<boolean>(20).fill(true), false, false]);
    // Otra IP no se ve afectada.
    expect(await limites.permitir('201.0.0.2', 'crear')).toBe(true);
  });

  it('procesar y aprobar: 40 por hora, cada acción con su propio contador', async () => {
    const { limites } = preparar();
    expect(LIMITE_POR_HORA).toEqual({ crear: 20, procesar: 40, aprobar: 40, avisos: 5 });
    expect((await veces(41, () => limites.permitir('201.0.0.1', 'procesar'))).filter(Boolean)).toHaveLength(40);
    expect((await veces(41, () => limites.permitir('201.0.0.1', 'aprobar'))).filter(Boolean)).toHaveLength(40);
    expect(await limites.permitir('201.0.0.1', 'procesar')).toBe(false);
    expect(await limites.permitir('201.0.0.1', 'crear')).toBe(true);
  });

  it('treinta peticiones simultáneas no pasan del tope', async () => {
    const { limites } = preparar();
    const r = await Promise.all(Array.from({ length: 30 }, () => limites.permitir('201.0.0.1', 'crear')));
    expect(r.filter(Boolean)).toHaveLength(20);
  });

  it('el contador es por hora de reloj y vence en una hora', async () => {
    const { limites, almacen, avanzar } = preparar();
    await veces(6, () => limites.permitir('201.0.0.1', 'crear'));
    expect(almacen.claves().sort()).toEqual(['limite:crear:ip:201.0.0.1:2026-12-12T15', 'limite:dia:2026-12-12']);
    expect(almacen.restante('limite:crear:ip:201.0.0.1:2026-12-12T15')).toBe(3_600_000);
    expect(almacen.restante('limite:dia:2026-12-12')).toBe(86_400_000);

    avanzar(50 * 60); // 16:00
    expect(await limites.permitir('201.0.0.1', 'crear')).toBe(true);
    avanzar(3600); // la clave de las 15 ya no existe
    expect(almacen.claves()).not.toContain('limite:crear:ip:201.0.0.1:2026-12-12T15');
  });

  it('tope diario de casos entre todas las IP; no limita procesar ni aprobar', async () => {
    const { limites, avanzar } = preparar(3);
    expect(await limites.permitir('201.0.0.1', 'crear')).toBe(true);
    expect(await limites.permitir('201.0.0.2', 'crear')).toBe(true);
    expect(await limites.permitir('201.0.0.3', 'crear')).toBe(true);
    expect(await limites.permitir('201.0.0.4', 'crear')).toBe(false);
    expect(await limites.permitir('201.0.0.4', 'procesar')).toBe(true);
    expect(await limites.permitir('201.0.0.4', 'aprobar')).toBe(true);
    avanzar(86_400); // al día siguiente
    expect(await limites.permitir('201.0.0.4', 'crear')).toBe(true);
  });

  it('una creación rechazada por IP no gasta el tope diario', async () => {
    const { limites, almacen } = preparar();
    await veces(25, () => limites.permitir('201.0.0.1', 'crear'));
    expect(await almacen.get('limite:dia:2026-12-12')).toBe('20');
  });

  it('una IP con caracteres raros no rompe las claves', async () => {
    const { limites, almacen } = preparar();
    expect(await limites.permitir('2001:db8::1', 'crear')).toBe(true);
    expect(await limites.permitir('1.2.3.4\r\n*:{x}', 'procesar')).toBe(true);
    expect(await limites.permitir('', 'aprobar')).toBe(true);
    expect(almacen.claves().sort()).toEqual([
      'limite:aprobar:ip:desconocida:2026-12-12T15', 'limite:crear:ip:2001:db8::1:2026-12-12T15',
      'limite:dia:2026-12-12', 'limite:procesar:ip:1.2.3.4:x:2026-12-12T15',
    ]);
  });
});

// Con PRUEBA_REDIS_REAL=1 el guion `contar` corre en un Redis de verdad (ver repositorio.test.ts).
describe.runIf(process.env.PRUEBA_REDIS_REAL === '1')('límites · Redis real', () => {
  it('cuenta de forma atómica y pone vencimiento', async () => {
    const { crearAlmacenUpstash } = await import('@/services');
    try {
      process.loadEnvFile('.env.local');
    } catch { /* las variables pueden venir del entorno */ }
    const almacen = crearAlmacenUpstash({ url: process.env.KV_REST_API_URL ?? '', token: process.env.KV_REST_API_TOKEN ?? '' });
    const prefijo = `prueba:${Date.now().toString(36)}:`;
    const ahora = () => new Date('2026-12-12T15:10:00.000Z');
    const limites = crearLimitesRedis(almacen, { limiteDiario: 150, ahora, prefijo });
    const r = await Promise.all(Array.from({ length: 24 }, () => limites.permitir('201.0.0.1', 'crear')));
    expect(r.filter(Boolean)).toHaveLength(20);
    expect(await almacen.get(`${prefijo}limite:crear:ip:201.0.0.1:2026-12-12T15`)).toBe('24');
    expect(await almacen.get(`${prefijo}limite:dia:2026-12-12`)).toBe('20');
    await almacen.del(`${prefijo}limite:crear:ip:201.0.0.1:2026-12-12T15`, `${prefijo}limite:dia:2026-12-12`);
  });
});
