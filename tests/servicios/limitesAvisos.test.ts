// R3 en «Avísame»: 5 por IP por hora, sin tocar el contador diario ni los límites de las demás acciones.
import { describe, expect, it } from 'vitest';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearLimitesRedis, LIMITE_POR_HORA } from '@/services/limites';
import { ipDePlataforma } from '@/services/misEnlaces/ip';

describe('límite de avisos (R3)', () => {
  it('la sexta petición de la misma IP en la hora se rechaza; otra IP sigue', async () => {
    const ahora = () => new Date('2026-12-11T18:10:00.000Z');
    const limites = crearLimitesRedis(crearAlmacenMemoria(ahora), { limiteDiario: 1, ahora });
    const r: boolean[] = [];
    for (let i = 0; i < 6; i++) r.push(await limites.permitir('203.0.113.7', 'avisos'));
    expect(r).toEqual([true, true, true, true, true, false]);
    expect(await limites.permitir('203.0.113.8', 'avisos')).toBe(true);
    // No consume el tope diario de casos: con limiteDiario 1, crear sigue permitido una vez.
    expect(await limites.permitir('203.0.113.7', 'crear')).toBe(true);
  });

  it('las demás acciones conservan sus límites', () => {
    expect(LIMITE_POR_HORA).toEqual({ crear: 20, procesar: 40, aprobar: 40, avisos: 5 });
  });

  it('la IP es la de la plataforma, no una cabecera que el cliente pueda fijar', () => {
    const p = new Request('https://ejemplo.test', { headers: { 'x-forwarded-for': '198.51.100.1', 'x-real-ip': '203.0.113.7' } });
    expect(ipDePlataforma(p, { VERCEL: '1' })).toBe('203.0.113.7');
  });
});
