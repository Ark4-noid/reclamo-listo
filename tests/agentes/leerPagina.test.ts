import { describe, expect, it, vi } from 'vitest';
import { PaginaNoPermitida, leerPaginaSegura, textoDeHtml, urlPermitida } from '@/agents/leerPagina';

const DOMINIOS = ['coppel.com', 'centrodeayuda.coppel.com'];

const html = (cuerpo: string, init: ResponseInit = {}) =>
  new Response(cuerpo, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });

const PAGINA = `<!doctype html><html><head><title>Centro de ayuda &amp; contacto</title>
<style>.x{color:red}</style><script>var correo = "trampa@otro.com";</script></head>
<body><h1>Comun&iacute;cate</h1><p>Correo:&nbsp;<a href="mailto:atencion@coppel.com?subject=x">Escr&iacute;benos</a></p>
<!-- oculto@coppel.com --><p>Tel&#233;fono 800 220 7735</p></body></html>`;

describe('leerPaginaSegura', () => {
  it('devuelve la dirección final, el título y el texto visible, con el correo del enlace', async () => {
    const pedir = vi.fn(async () => html(PAGINA));
    const pagina = await leerPaginaSegura('https://centrodeayuda.coppel.com/s/', DOMINIOS, { fetch: pedir });
    expect(pagina.url).toBe('https://centrodeayuda.coppel.com/s/');
    expect(pagina.titulo).toBe('Centro de ayuda & contacto');
    expect(pagina.texto).toContain('Comunícate');
    expect(pagina.texto).toContain('atencion@coppel.com');
    expect(pagina.texto).toContain('Teléfono 800 220 7735');
    // Ni scripts, ni estilos, ni comentarios, ni etiquetas.
    expect(pagina.texto).not.toMatch(/trampa|color:red|oculto|<|subject=/);
    expect(pedir).toHaveBeenCalledWith('https://centrodeayuda.coppel.com/s/', expect.objectContaining({ redirect: 'manual' }));
  });

  it('solo abre https de un dominio de la lista, sin credenciales ni puerto', async () => {
    const pedir = vi.fn(async () => html(PAGINA));
    for (const url of [
      'http://coppel.com/ayuda',
      'https://coppel.com.evil.com/ayuda',
      'https://evilcoppel.com/',
      'https://coppel.com@evil.com/',
      'https://usuario:clave@coppel.com/',
      'https://coppel.com:8443/',
      'https://127.0.0.1/',
      'file:///etc/passwd',
      'no es una url',
    ]) {
      await expect(leerPaginaSegura(url, DOMINIOS, { fetch: pedir }), url).rejects.toBeInstanceOf(PaginaNoPermitida);
    }
    expect(pedir).not.toHaveBeenCalled();
    // Un subdominio del sitio oficial sí vale.
    expect(urlPermitida('https://www.coppel.com/contacto', DOMINIOS).hostname).toBe('www.coppel.com');
    expect(urlPermitida('https://WWW.Coppel.com./contacto', DOMINIOS).protocol).toBe('https:');
  });

  it('sigue redirecciones dentro del sitio y rechaza las que salen de él', async () => {
    const dentro = vi.fn(async (url: string | URL | Request) => (String(url) === 'https://coppel.com/ayuda'
      ? new Response(null, { status: 301, headers: { location: 'https://centrodeayuda.coppel.com/s/' } })
      : html(PAGINA)));
    expect((await leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { fetch: dentro })).url).toBe('https://centrodeayuda.coppel.com/s/');
    expect(dentro).toHaveBeenCalledTimes(2);

    const relativa = vi.fn(async (url: string | URL | Request) => (String(url).endsWith('/a')
      ? new Response(null, { status: 302, headers: { location: '/b?x=1' } })
      : html(PAGINA)));
    expect((await leerPaginaSegura('https://coppel.com/a', DOMINIOS, { fetch: relativa })).url).toBe('https://coppel.com/b?x=1');

    for (const location of ['https://evil.com/phishing', 'http://coppel.com/sin-cifrar', '//evil.com/x']) {
      const fuera = vi.fn(async () => new Response(null, { status: 302, headers: { location } }));
      await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { fetch: fuera }), location).rejects.toBeInstanceOf(PaginaNoPermitida);
      expect(fuera).toHaveBeenCalledTimes(1); // nunca se pide la dirección de fuera
    }

    const bucle = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://coppel.com/otra' } }));
    await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { fetch: bucle })).rejects.toThrow(/demasiadas/);
    expect(bucle).toHaveBeenCalledTimes(4);
  });

  it('rechaza respuestas con error, que no son texto o que pesan más del tope', async () => {
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { fetch: async () => html('no', { status: 404 }) })).rejects.toThrow(/404/);
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, {
      fetch: async () => new Response('%PDF-1.7', { headers: { 'content-type': 'application/pdf' } }),
    })).rejects.toThrow(/texto/);

    // Tope por la cabecera…
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, {
      fetch: async () => html('x', { headers: { 'content-type': 'text/html', 'content-length': '600000' } }),
    })).rejects.toThrow(/pesa/);
    // …y por lo que de verdad llega, aunque la cabecera no lo diga.
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { fetch: async () => html('a'.repeat(1200)), maxBytes: 1000 })).rejects.toThrow(/pesa/);
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { fetch: async () => html('a'.repeat(900)), maxBytes: 1000 })).resolves.toBeTruthy();
  });

  it('recorta el texto a 8.000 caracteres', async () => {
    const pagina = await leerPaginaSegura('https://coppel.com/x', DOMINIOS, { fetch: async () => html(`<p>${'palabra '.repeat(3000)}</p>`) });
    expect(pagina.texto.length).toBe(8000);
  });

  it('corta la descarga al vencer su tope o al abortarse la corrida', async () => {
    const colgado = (_url: string | URL | Request, init?: RequestInit) => new Promise<Response>((_ok, rechazar) => {
      init?.signal?.addEventListener('abort', () => rechazar(init.signal?.reason ?? new Error('abortado')));
    });
    await expect(leerPaginaSegura('https://coppel.com/lenta', DOMINIOS, { fetch: colgado, topeMs: 20 })).rejects.toMatchObject({ name: 'TimeoutError' });

    const corrida = new AbortController();
    const pendiente = leerPaginaSegura('https://coppel.com/lenta', DOMINIOS, { fetch: colgado, signal: corrida.signal });
    corrida.abort(new Error('presupuesto agotado'));
    await expect(pendiente).rejects.toThrow('presupuesto agotado');
  });

  it('textoDeHtml conserva los saltos entre bloques y deja a la vista los enlaces https', () => {
    const { titulo, texto } = textoDeHtml('<div>Uno</div><div>Dos <a href="https://coppel.com/contacto">Formulario</a></div>');
    expect(titulo).toBeNull();
    expect(texto).toBe('Uno\nDos https://coppel.com/contacto Formulario');
  });
});
