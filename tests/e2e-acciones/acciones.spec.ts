// Correos con acciones (C6) en el celular, 375 px: del enlace del correo a la acción confirmada.
// Un enlace de correo NUNCA ejecuta una acción con un GET: la acción ocurre con «Confirmar» (POST).
import { expect, test } from '@playwright/test';
import { leer } from '../e2e/apoyo/caso';
import { casoEnviado, estadoSuscripcion, ruta, sinInfraccionesSerias, suscripcionVigilando } from './apoyo';

test.describe('correo de seguimiento → enlace → confirmar', () => {
  test('«Sí, se resolvió»: la página abre con esa opción marcada y, al confirmar, el caso queda resuelto (EV-52)', async ({ page, request, baseURL }) => {
    const { caso, correo } = await casoEnviado(request, baseURL!);
    const [si] = correo.botones;
    expect(si.etiqueta).toBe('Sí, se resolvió');

    const respuesta = await page.goto(ruta(si.url));
    expect(respuesta!.status()).toBe(200);
    const cabeceras = respuesta!.headers();
    expect(cabeceras['cache-control']).toContain('no-store');
    expect(cabeceras['referrer-policy']).toBe('no-referrer');
    expect(cabeceras['x-robots-tag']).toContain('noindex');

    await expect(page.getByText(`Tu reclamo a ${caso.hechos!.tienda}`)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: '¿Te respondieron?' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Sí, se resolvió/ })).toBeChecked();
    await expect(page.getByRole('radio', { name: /No me han respondido/ })).not.toBeChecked();
    await expect(page.getByText('Abrir el enlace no cambió nada. Solo cuenta cuando confirmas.')).toBeVisible();
    // Abrir la página no cambió nada.
    expect((await leer(request, caso.id)).caso.estado).toBe('enviado');
    await sinInfraccionesSerias(page);

    // Áreas táctiles de 44 px.
    for (const el of [page.getByRole('button', { name: 'Confirmar' }), page.getByRole('link', { name: 'Abrir mi caso' })]) {
      expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByRole('button', { name: 'Confirmar' }).click();
    await page.waitForURL(`**/caso/${caso.id}`);
    expect((await leer(request, caso.id)).caso.estado).toBe('resuelto');

    // Volver a abrir el otro botón del correo: «Ya nos dijiste que…», sin Confirmar.
    await page.goto(ruta(correo.botones[1].url));
    await expect(page.getByRole('heading', { name: 'Ya nos dijiste que se resolvió.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Abrir mi caso' })).toHaveAttribute('href', `/caso/${caso.id}`);
  });

  test('EV-50 / EV-51 / EV-105: cien GET y un HEAD de un filtro de correo no cambian nada', async ({ request, baseURL }) => {
    const { caso, correo } = await casoEnviado(request, baseURL!);
    const antes = (await leer(request, caso.id)).caso;
    const filtro = { 'user-agent': 'Mozilla/5.0 (compatible; Barracuda Sentinel link scanner)' };
    for (let i = 0; i < 100; i += 1) {
      const r = await request.get(ruta(correo.botones[i % 2]!.url), { headers: filtro });
      expect(r.status()).toBe(200);
    }
    expect((await request.head(ruta(correo.botones[0].url), { headers: filtro })).status()).toBe(200);
    // Revisión #74: prefetch y después HEAD (aislado, sin renderizar); otros métodos, 405.
    expect((await request.get(ruta(correo.botones[0].url), { headers: { purpose: 'prefetch' } })).status()).toBe(200);
    const head = await request.head(ruta(correo.botones[0].url));
    expect(head.status()).toBe(200);
    expect(head.headers()['cache-control']).toContain('no-store');
    expect((await request.fetch(ruta(correo.botones[0].url), { method: 'OPTIONS' })).status()).toBe(405);
    expect((await request.post(ruta(correo.botones[0].url), { headers: { origin: baseURL! } })).status()).toBe(405);
    const despues = (await leer(request, caso.id)).caso;
    expect(despues).toEqual(antes);
  });

  test('sin JavaScript no se puede confirmar: «Confirmar» deshabilitado, aviso y salida al caso; nada cambia', async ({ browser, request, baseURL }) => {
    const { caso, correo } = await casoEnviado(request, baseURL!);
    const contexto = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    const page = await contexto.newPage();
    await page.goto(`${baseURL}${ruta(correo.botones[0].url)}`);
    await expect(page.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    await expect(page.getByText('Para confirmar aquí necesitas activar JavaScript.', { exact: false })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir mi caso' })).toHaveAttribute('href', `/caso/${caso.id}`);
    expect((await leer(request, caso.id)).caso.estado).toBe('enviado');
    await contexto.close();
  });

  test('revisión #74 (1): un POST desde otro sitio con un token válido no confirma nada (403)', async ({ request, baseURL }) => {
    const { caso, correo } = await casoEnviado(request, baseURL!);
    const token = ruta(correo.botones[0].url).slice(3);
    const ataque = await request.post('/api/acciones', {
      form: { token }, headers: { origin: 'https://attacker.example', 'sec-fetch-site': 'cross-site' },
    });
    expect(ataque.status()).toBe(403);
    const ajeno = await request.post('/api/acciones', { data: { token }, headers: { origin: 'https://attacker.example' } });
    expect(ajeno.status()).toBe(403);
    expect((await leer(request, caso.id)).caso.estado).toBe('enviado');
  });

  test('EV-55 y EV-56: enlace manipulado y enlace con firma ajena', async ({ page, request, baseURL }) => {
    const { correo } = await casoEnviado(request, baseURL!);
    const token = ruta(correo.botones[0].url).slice(3);
    const cambiado = `${token.slice(0, 12)}${token[12] === 'A' ? 'B' : 'A'}${token.slice(13)}`;
    await page.goto(`/a/${cambiado}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Este enlace no es válido.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ir al inicio' })).toBeVisible();
    await expect(page.getByText('Tu reclamo a')).toHaveCount(0); // no revela el caso
    const post = await request.post('/api/acciones', { data: { token: cambiado }, headers: { origin: baseURL! } });
    expect(post.status()).toBe(400);
  });
});

test.describe('aviso de suscripción → enlace → cambiar de opción → confirmar', () => {
  test('abre «Cancelar», cambia a «Mantener», confirma; después «Cancelar» dice «Ya nos dijiste que la mantienes»', async ({ page, request, baseURL }) => {
    const { s, correo } = await suscripcionVigilando(request, baseURL!);
    const [cancelar, mantener] = correo.botones;
    expect([cancelar.etiqueta, mantener.etiqueta]).toEqual(['Cancelar', 'Mantener']);

    await page.goto(ruta(cancelar.url));
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué hacemos con tu suscripción?' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Cancelar/ })).toBeChecked();
    await expect(page.getByText(/No hacemos nada\. .+ te cobra/)).toBeVisible();
    await sinInfraccionesSerias(page);

    await page.getByRole('radio', { name: /^Mantener/ }).check();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await page.waitForURL(`**/suscripcion/${s.id}`);
    const despues = await estadoSuscripcion(request, s.id);
    expect(despues.estado).toBe('mantenida');

    await page.goto(ruta(cancelar.url));
    await expect(page.getByRole('heading', { name: 'Ya nos dijiste que la mantienes.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar' })).toHaveCount(0);
    const post = await request.post('/api/acciones', { data: { token: ruta(cancelar.url).slice(3) }, headers: { origin: baseURL! } });
    expect(post.status()).toBe(409);
    expect(await post.json()).toMatchObject({ error: { codigo: 'YA_DECIDIDO' }, decision: 'mantener' });
  });

  test('las dos opciones pesan lo mismo: mismo tamaño y mismo estilo sin marcar', async ({ page, request, baseURL }) => {
    const { correo } = await suscripcionVigilando(request, baseURL!);
    await page.goto(ruta(correo.botones[0].url));
    const etiquetas = page.locator('fieldset label');
    await expect(etiquetas).toHaveCount(2);
    const [a, b] = [await etiquetas.nth(0).boundingBox(), await etiquetas.nth(1).boundingBox()];
    expect(Math.abs(a!.width - b!.width)).toBeLessThan(1);
    expect(a!.height).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
    // Sin marcar, las dos son idénticas.
    await page.getByRole('radio', { name: /^Mantener/ }).check();
    await page.getByRole('radio', { name: /^Cancelar/ }).check();
    const estilo = (i: number) => etiquetas.nth(i).evaluate(el => {
      const c = getComputedStyle(el);
      return [c.fontSize, c.fontWeight, c.borderWidth, c.paddingTop].join('|');
    });
    expect(await estilo(0)).toBe(await estilo(1));
  });
});
