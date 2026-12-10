import { describe, expect, it, vi } from 'vitest';
import { PaginaNoPermitida, esDireccionPublica, leerPaginaSegura, textoDeHtml, urlPermitida } from '@/agents/leerPagina';

const DOMINIOS = ['coppel.com', 'centrodeayuda.coppel.com'];
const PUBLICO = async () => ['200.57.3.10'];

const html = (cuerpo: string, init: ResponseInit = {}) =>
  new Response(cuerpo, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });

const PAGINA = `<!doctype html><html><head><title>Centro de ayuda &amp; contacto</title>
<style>.x{color:red}</style><script>var correo = "trampa@otro.com";</script></head>
<body><h1>Comun&iacute;cate</h1><p>Correo:&nbsp;<a href="mailto:atencion@coppel.com?subject=x">Escr&iacute;benos</a></p>
<!-- oculto@coppel.com --><p>Tel&#233;fono 800 220 7735</p></body></html>`;

describe('leerPaginaSegura', () => {
  it('devuelve la dirección final, el título y el texto visible, con el correo del enlace', async () => {
    const pedir = vi.fn(async () => html(PAGINA));
    const pagina = await leerPaginaSegura('https://centrodeayuda.coppel.com/s/', DOMINIOS, { resolver: PUBLICO, fetch: pedir });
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
      await expect(leerPaginaSegura(url, DOMINIOS, { resolver: PUBLICO, fetch: pedir }), url).rejects.toBeInstanceOf(PaginaNoPermitida);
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
    expect((await leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { resolver: PUBLICO, fetch: dentro })).url).toBe('https://centrodeayuda.coppel.com/s/');
    expect(dentro).toHaveBeenCalledTimes(2);

    const relativa = vi.fn(async (url: string | URL | Request) => (String(url).endsWith('/a')
      ? new Response(null, { status: 302, headers: { location: '/b?x=1' } })
      : html(PAGINA)));
    expect((await leerPaginaSegura('https://coppel.com/a', DOMINIOS, { resolver: PUBLICO, fetch: relativa })).url).toBe('https://coppel.com/b?x=1');

    for (const location of ['https://evil.com/phishing', 'http://coppel.com/sin-cifrar', '//evil.com/x']) {
      const fuera = vi.fn(async () => new Response(null, { status: 302, headers: { location } }));
      await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { resolver: PUBLICO, fetch: fuera }), location).rejects.toBeInstanceOf(PaginaNoPermitida);
      expect(fuera).toHaveBeenCalledTimes(1); // nunca se pide la dirección de fuera
    }

    const bucle = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://coppel.com/otra' } }));
    await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { resolver: PUBLICO, fetch: bucle })).rejects.toThrow(/demasiadas/);
    expect(bucle).toHaveBeenCalledTimes(4);
  });

  it('rechaza respuestas con error, que no son texto o que pesan más del tope', async () => {
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO, fetch: async () => html('no', { status: 404 }) })).rejects.toThrow(/404/);
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO,
      fetch: async () => new Response('%PDF-1.7', { headers: { 'content-type': 'application/pdf' } }),
    })).rejects.toThrow(/texto/);

    // Tope por la cabecera…
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO,
      fetch: async () => html('x', { headers: { 'content-type': 'text/html', 'content-length': '600000' } }),
    })).rejects.toThrow(/pesa/);
    // …y por lo que de verdad llega, aunque la cabecera no lo diga.
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO, fetch: async () => html('a'.repeat(1200)), maxBytes: 1000 })).rejects.toThrow(/pesa/);
    await expect(leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO, fetch: async () => html('a'.repeat(900)), maxBytes: 1000 })).resolves.toBeTruthy();
  });

  it('recorta el texto a 8.000 caracteres', async () => {
    const pagina = await leerPaginaSegura('https://coppel.com/x', DOMINIOS, { resolver: PUBLICO, fetch: async () => html(`<p>${'palabra '.repeat(3000)}</p>`) });
    expect(pagina.texto.length).toBe(8000);
  });

  it('corta la descarga al vencer su tope o al abortarse la corrida', async () => {
    const colgado = (_url: string | URL | Request, init?: RequestInit) => new Promise<Response>((_ok, rechazar) => {
      init?.signal?.addEventListener('abort', () => rechazar(init.signal?.reason ?? new Error('abortado')));
    });
    await expect(leerPaginaSegura('https://coppel.com/lenta', DOMINIOS, { resolver: PUBLICO, fetch: colgado, topeMs: 20 })).rejects.toMatchObject({ name: 'TimeoutError' });

    const corrida = new AbortController();
    const pendiente = leerPaginaSegura('https://coppel.com/lenta', DOMINIOS, { resolver: PUBLICO, fetch: colgado, signal: corrida.signal });
    corrida.abort(new Error('presupuesto agotado'));
    await expect(pendiente).rejects.toThrow('presupuesto agotado');
  });

  it('nunca abre una IP escrita a mano, ni aunque esté en la lista de dominios', async () => {
    const pedir = vi.fn(async () => html(PAGINA));
    for (const [url, lista] of [
      ['https://127.0.0.1/', ['127.0.0.1']],
      ['https://10.0.0.5/admin', ['10.0.0.5']],
      ['https://200.57.3.10/', ['200.57.3.10']], // tampoco una pública
      ['https://[::1]/', ['[::1]', '::1']],
      ['https://[fd00::1]/', ['[fd00::1]']],
      ['https://2130706433/', ['2130706433', '127.0.0.1']], // 127.0.0.1 escrita como entero
      ['https://0x7f.0.0.1/', ['0x7f.0.0.1', '127.0.0.1']],
    ] as [string, string[]][]) {
      expect(() => urlPermitida(url, lista), url).toThrow(PaginaNoPermitida);
      await expect(leerPaginaSegura(url, lista, { fetch: pedir, resolver: PUBLICO }), url).rejects.toBeInstanceOf(PaginaNoPermitida);
    }
    expect(pedir).not.toHaveBeenCalled();
  });

  it('no pide un nombre permitido que resuelve a una dirección privada, reservada, de enlace local o de bucle', async () => {
    const pedir = vi.fn(async () => html(PAGINA));
    for (const direcciones of [
      ['10.1.2.3'], ['127.0.0.1'], ['169.254.169.254'], ['192.168.1.10'], ['172.20.0.1'], ['100.64.0.1'], ['0.0.0.0'],
      ['::1'], ['fe80::1'], ['fd12:3456::1'], ['::ffff:10.0.0.1'], ['::ffff:7f00:1'], ['64:ff9b::a00:1'],
      ['200.57.3.10', '10.0.0.1'], // basta una privada entre varias
      ['no-es-una-ip'],
      [],
    ]) {
      const intento = leerPaginaSegura('https://interno.coppel.com/', DOMINIOS, { fetch: pedir, resolver: async () => direcciones });
      await expect(intento, direcciones.join(',')).rejects.toBeInstanceOf(PaginaNoPermitida);
    }
    await expect(leerPaginaSegura('https://interno.coppel.com/', DOMINIOS, { fetch: pedir, resolver: async () => { throw new Error('ENOTFOUND'); } }))
      .rejects.toThrow(/No se pudo resolver/);
    expect(pedir).not.toHaveBeenCalled();

    for (const ip of ['200.57.3.10', '8.8.8.8', '2606:4700::1111', '::ffff:200.57.3.10']) expect(esDireccionPublica(ip), ip).toBe(true);
    for (const ip of ['224.0.0.1', '255.255.255.255', '198.18.0.1', '192.0.2.1', '2001:db8::1', 'ff02::1', '::', 'fc00::1', '2002:a00:1::1']) expect(esDireccionPublica(ip), ip).toBe(false);
  });

  it('comprueba el destino en cada salto: una redirección a un nombre permitido con dirección privada no se sigue', async () => {
    const resolver = vi.fn(async (host: string) => (host === 'intranet.coppel.com' ? ['10.0.0.8'] : ['200.57.3.10']));
    const pedir = vi.fn(async (url: string | URL | Request) => (String(url) === 'https://coppel.com/ayuda'
      ? new Response(null, { status: 302, headers: { location: 'https://intranet.coppel.com/secreto' } })
      : html('<p>datos internos</p>')));
    await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { fetch: pedir, resolver })).rejects.toThrow(/no resuelve a una dirección pública/);
    expect(pedir).toHaveBeenCalledTimes(1); // el destino privado nunca se pide
    expect(resolver.mock.calls.map(c => c[0])).toEqual(['coppel.com', 'intranet.coppel.com']);

    // Tampoco una redirección a una IP literal.
    const aIp = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/latest/meta-data' } }));
    await expect(leerPaginaSegura('https://coppel.com/ayuda', DOMINIOS, { fetch: aIp, resolver: PUBLICO })).rejects.toBeInstanceOf(PaginaNoPermitida);
    expect(aIp).toHaveBeenCalledTimes(1);
  });

  it('deja escrito el destino completo de cada enlace, con los relativos resueltos contra la página', async () => {
    const pagina = await leerPaginaSegura('https://coppel.com/ayuda/', DOMINIOS, {
      resolver: PUBLICO,
      fetch: async () => html('<a href="/contacto/reclamos#form">Reclamos</a> <a href=\'quejas?tipo=1&amp;x=2\'>Quejas</a> <a href="javascript:alert(1)">x</a> <a href="http://coppel.com/sin-cifrar">y</a>'),
    });
    expect(pagina.texto).toBe('https://coppel.com/contacto/reclamos Reclamos https://coppel.com/ayuda/quejas?tipo=1&x=2 Quejas x y');
  });

  it('textoDeHtml conserva los saltos entre bloques y deja a la vista los enlaces https', () => {
    const { titulo, texto } = textoDeHtml('<div>Uno</div><div>Dos <a href="https://coppel.com/contacto">Formulario</a></div>');
    expect(titulo).toBeNull();
    expect(texto).toBe('Uno\nDos https://coppel.com/contacto Formulario');
  });
});
