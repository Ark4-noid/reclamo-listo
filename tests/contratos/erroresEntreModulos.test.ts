import { describe, expect, it, vi } from 'vitest';

import { CorridaObsoleta, ErrorAgente, ErrorReclamo, TransicionInvalida } from '@/contracts/errores';

// En `next dev` cada ruta puede cargar su propia copia del módulo de errores:
// un error creado por una copia tiene que reconocerse con `instanceof` en otra.
describe('errores de dominio entre copias del módulo', () => {
  it('reconoce errores creados por otra copia del módulo', async () => {
    vi.resetModules();
    const otra = await import('@/contracts/errores');
    expect(otra.ErrorReclamo).not.toBe(ErrorReclamo);

    expect(new otra.ErrorReclamo('CASO_NO_EXISTE') instanceof ErrorReclamo).toBe(true);
    expect(new otra.ErrorAgente('ERROR_INTERNO', { seRecupera: false }) instanceof ErrorAgente).toBe(true);
    expect(new otra.CorridaObsoleta('caso', 'run') instanceof CorridaObsoleta).toBe(true);
    expect(new otra.TransicionInvalida('enviado', 'recibido') instanceof TransicionInvalida).toBe(true);
  });

  it('no confunde una clase con otra ni con un error cualquiera', () => {
    expect(new Error('x') instanceof ErrorReclamo).toBe(false);
    expect(new CorridaObsoleta('caso', 'run') instanceof ErrorReclamo).toBe(false);
    expect(new ErrorReclamo('CASO_NO_EXISTE') instanceof ErrorAgente).toBe(false);
    const nada: unknown = null;
    expect(nada instanceof ErrorReclamo).toBe(false);
  });
});
