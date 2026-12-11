// Correcciones de la revisión del PR #64: lectura acotada, enlace de plazos y registro del correo falso.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearCorreoConsola } from '@/fakes/serviciosFalsos';
import { leerCuerpoAcotado } from '@/services/misEnlaces/cuerpo';
import { lectorPlazos } from '@/services/misEnlaces/lectores';

function flujo(bloques: number, tamano: number): { req: Request; leidos: () => number } {
  let leidos = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      leidos++;
      c.enqueue(new Uint8Array(tamano).fill(32));
      if (leidos === bloques) c.close();
    },
  });
  const init: RequestInit & { duplex: string } = { method: 'POST', body, duplex: 'half' };
  return { req: new Request('http://localhost/api/mis-enlaces', init), leidos: () => leidos };
}

afterEach(() => vi.restoreAllMocks());

describe('leerCuerpoAcotado', () => {
  it('lee un cuerpo chico completo', async () => {
    const r = new Request('http://x', { method: 'POST', body: '{"correo":"a@b.cl"}' });
    expect(await leerCuerpoAcotado(r, 512)).toBe('{"correo":"a@b.cl"}');
  });

  it('un cuerpo de 512 bytes exactos se acepta; 513 no', async () => {
    expect(await leerCuerpoAcotado(flujo(1, 512).req, 512)).toHaveLength(512);
    expect(await leerCuerpoAcotado(flujo(1, 513).req, 512)).toBeNull();
  });

  it('sin Content-Length corta el flujo al pasar el tope', async () => {
    const f = flujo(100, 200);
    expect(await leerCuerpoAcotado(f.req, 512)).toBeNull();
    expect(f.leidos()).toBeLessThanOrEqual(4);
  });

  it('con Content-Length mayor al tope no lee nada', async () => {
    const r = new Request('http://x', { method: 'POST', body: 'x'.repeat(600), headers: { 'content-length': '600' } });
    expect(await leerCuerpoAcotado(r, 512)).toBeNull();
  });
});

describe('lector de plazos', () => {
  it('enlaza a /plazos/{id}, no a /caso/{id}', async () => {
    const id = 'plazos_prueba_00000000001';
    const leer = lectorPlazos(async () => ({ id, tienda: 'Casa Norte', correo: 'a@b.cl', actualizadoEn: '2026-12-12T15:00:00.000Z' }), 'http://localhost:3000/');
    expect(await leer(id)).toMatchObject({ url: `http://localhost:3000/plazos/${id}`, titulo: 'Casa Norte', tipoTexto: 'Plazos', correo: 'a@b.cl' });
    expect(await lectorPlazos(async () => null, 'http://x')(id)).toBeNull();
  });
});

describe('correo falso', () => {
  it('no escribe destinatarios en el registro del servidor', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const correo = crearCorreoConsola({ buzonDemo: 'buzon@x.test', permitidos: ['mariana@example.com'] });
    await correo.enviar({ para: 'mariana@example.com', cc: 'buzon@x.test', asunto: 'Tus enlaces de Reclamo Listo', texto: 't', claveIdempotencia: 'k' });
    const escrito = log.mock.calls.flat().join(' ');
    expect(escrito).toContain('Tus enlaces de Reclamo Listo');
    expect(escrito).not.toMatch(/@|mariana|buzon/i);
  });
});
