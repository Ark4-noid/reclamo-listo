// Landing, acceso a la app y guía de uso: el botón «Abrir la app», la ruta /app, /guia (video, índice y anclas)
// y axe en claro y en oscuro. Aquí ENTRADA_UNICA está apagada: la entrada de / y de /app es el formulario de
// siempre. Con la bandera encendida lo cubre tests/e2e-entrada/app.spec.ts.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SECCIONES = [
  ['video', 'Video'], ['que-es', 'Qué es Reclamo Listo'], ['empezar', 'Cómo empezar'],
  ['kit-pruebas', '¿No tienes un documento a mano?'], ['caminos', 'Los caminos'],
  ['equipo', 'Tu equipo'], ['carta', 'Revisar y aprobar la carta'], ['despues', 'Después de enviar'],
  ['mis-casos', 'Mis casos'], ['privacidad', 'Privacidad y límites'], ['deska', 'Paneles de Deska'],
  ['preguntas', 'Preguntas frecuentes'],
] as const;

const accesos = (page: Page) => page.getByRole('navigation', { name: 'Accesos' });
const indice = (page: Page) => page.getByRole('navigation', { name: 'En esta guía' });

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const [scroll, cliente] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(scroll, 'sin scroll horizontal').toBeLessThanOrEqual(cliente!);
}

test.describe('Acceso a la app', () => {
  test('«Abrir la app» lleva a /app, con el saludo, la entrada y «Mis casos»', async ({ page }) => {
    await page.goto('/');
    const boton = page.getByRole('banner').getByRole('link', { name: 'Abrir la app' });
    await expect(boton).toBeVisible();
    await expect(boton).toHaveAttribute('href', '/app');
    await boton.click();
    await expect(page).toHaveURL(/\/app$/);

    await expect(page.getByText('Tu equipo está listo.')).toBeVisible();
    // La misma entrada que en /: con la bandera apagada, el formulario de relato.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('main').locator('form')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Ver mis casos' })).toHaveAttribute('href', '/mis-casos');
    // Ya estás en la app: el botón no se repite, y no hay «volver».
    await expect(accesos(page).getByRole('link', { name: 'Abrir la app' })).toHaveCount(0);
    await expect(page.getByRole('banner').getByRole('link', { name: /^Volver/ })).toHaveCount(0);
    await sinDesbordeHorizontal(page);
  });

  test('a 375 px el encabezado no se rompe: logo, «Guía» y el botón en una fila', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const logo = (await page.getByRole('banner').getByRole('link', { name: 'Reclamo Listo, inicio' }).boundingBox())!;
    const guia = (await accesos(page).getByRole('link', { name: 'Guía' }).boundingBox())!;
    const boton = (await accesos(page).getByRole('link', { name: 'Abrir la app' }).boundingBox())!;
    expect(guia.x, 'la guía va después del logo').toBeGreaterThanOrEqual(logo.x + logo.width);
    expect(boton.x, 'el botón va a la derecha').toBeGreaterThanOrEqual(guia.x + guia.width);
    expect(boton.x + boton.width).toBeLessThanOrEqual(375);
    expect(Math.abs(boton.y + boton.height / 2 - (logo.y + logo.height / 2)), 'misma fila').toBeLessThan(8);
    for (const caja of [guia, boton]) expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
    await sinDesbordeHorizontal(page);
  });

  test('en escritorio los accesos van arriba a la derecha, con «Guía» y «Mis casos»', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(accesos(page)).toHaveCount(1);
    await expect(accesos(page).getByRole('link', { name: 'Guía' })).toHaveAttribute('href', '/guia');
    await expect(accesos(page).getByRole('link', { name: 'Mis casos' })).toHaveAttribute('href', '/mis-casos');
    const boton = (await accesos(page).getByRole('link', { name: 'Abrir la app' }).boundingBox())!;
    expect(boton.x, 'a la derecha').toBeGreaterThan(1440 / 2);
    expect(boton.y, 'arriba').toBeLessThan(80);
  });
});

test.describe('Marco de la landing', () => {
  test('la landing no lleva barra lateral ni pestañas; la app sí', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
    const cabeza = (await page.getByRole('banner').boundingBox())!;
    expect(cabeza.width, 'encabezado superior, a todo el ancho').toBe(1440);
    expect(cabeza.height).toBeLessThan(100);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    await sinDesbordeHorizontal(page);

    await page.goto('/app');
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    expect((await page.getByRole('banner').boundingBox())!.width, 'barra lateral').toBe(260);
  });

  test('«Saltar al contenido» es lo primero que toma el foco en la landing', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const salto = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(salto).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#contenido')).toBeFocused();
  });

  test('en celular «Mis casos» va en el pie de la landing', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Mis casos' })).toHaveAttribute('href', '/mis-casos');
    await sinDesbordeHorizontal(page);
  });
});

test.describe('Guía de uso', () => {
  test('el kit descarga documentos reales del repo y copia su relato', async ({ page, request, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/guia#kit-pruebas');
    const kit = page.locator('#kit-pruebas');
    await expect(kit.getByRole('link', { name: 'Descargar todo el kit (.zip)' })).toHaveAttribute('href', '/demo/kit/kit-reclamo-listo.zip');
    expect((await page.request.get('/demo/kit/kit-reclamo-listo.zip')).status()).toBe(200);
    await expect(kit.getByRole('heading', { level: 2 })).toHaveText('¿No tienes un documento a mano?');
    await expect(kit.getByRole('article')).toHaveCount(6);
    for (const link of await kit.getByRole('link', { name: 'Descargar PNG', exact: true }).all()) {
      const url = (await link.getAttribute('href'))!;
      await expect(link).toHaveAttribute('download', /\.png$/);
      const response = await request.get(url);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('image/png');
      const bytes = await response.body();
      expect(bytes.length).toBeLessThan(400_000);
      expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    }
    const compra = kit.getByRole('article', { name: 'Compra con falla' });
    await compra.getByRole('button', { name: 'Copiar relato de Compra con falla' }).click();
    await expect(compra.getByRole('status')).toHaveText('Relato copiado.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await compra.locator('p').first().innerText());
    const download = page.waitForEvent('download');
    await compra.getByRole('link', { name: 'Descargar PNG', exact: true }).click();
    expect((await download).suggestedFilename()).toBe('ticket-coppel.png');
    await sinDesbordeHorizontal(page);
  });

  test('el video va arriba, con póster, subtítulos y sin descargarse antes de tiempo', async ({ page, request }) => {
    await page.goto('/guia');
    await expect(page.getByRole('heading', { level: 1, name: 'Guía de uso' })).toBeVisible();
    const video = page.locator('#video video');
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute('preload', 'none');
    await expect(video).toHaveAttribute('poster', '/video/poster.jpg');
    await expect(video).toHaveJSProperty('controls', true);
    await expect(video.locator('source')).toHaveAttribute('src', '/video/reclamo-listo.mp4');
    await expect(video.locator('track')).toHaveAttribute('src', '/video/reclamo-listo.es.vtt');
    expect((await request.get('/video/poster.jpg')).headers()['content-type']).toContain('image/jpeg');
    expect((await request.head('/video/reclamo-listo.mp4')).status()).toBe(200);
    expect(await (await request.get('/video/reclamo-listo.es.vtt')).text()).toMatch(/^WEBVTT/);

    const transcripcion = page.locator('#video details');
    await expect(transcripcion.getByText('La presentas tú.', { exact: false })).toBeHidden();
    await transcripcion.locator('summary').click();
    await expect(transcripcion.getByText('La presentas tú.', { exact: false })).toBeVisible();
  });

  test('celular: el índice es plegable y cada ancla lleva a su sección', async ({ page }) => {
    await page.goto('/guia');
    await expect(indice(page)).toBeHidden();
    await page.locator('summary', { hasText: 'En esta guía' }).click();
    const enlaces = indice(page).getByRole('link');
    await expect(enlaces).toHaveText(SECCIONES.map(([, titulo]) => titulo));
    for (const [id, titulo] of SECCIONES) {
      await expect(indice(page).getByRole('link', { name: titulo, exact: true })).toHaveAttribute('href', `#${id}`);
      await expect(page.locator(`#${id}`)).toHaveCount(1);
      if (id !== 'video') await expect(page.locator(`#${id}`).getByRole('heading', { level: 2, name: titulo })).toBeAttached();
    }
    await indice(page).getByRole('link', { name: 'Después de enviar' }).click();
    await expect(page).toHaveURL(/#despues$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Después de enviar' })).toBeInViewport();
    await expect(indice(page), 'se pliega al elegir').toBeHidden();
    await sinDesbordeHorizontal(page);
  });

  test('escritorio: el índice queda fijo al lado y marca la sección que se lee', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/guia');
    await expect(indice(page)).toBeVisible();
    await expect(indice(page).getByRole('link')).toHaveCount(SECCIONES.length);
    const antes = (await indice(page).boundingBox())!;
    await indice(page).getByRole('link', { name: 'Preguntas frecuentes' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Preguntas frecuentes' })).toBeInViewport();
    await expect(indice(page).getByRole('link', { name: 'Preguntas frecuentes' })).toHaveAttribute('aria-current', 'location');
    const despues = (await indice(page).boundingBox())!;
    expect(despues.y, 'el índice sigue a la vista').toBeGreaterThanOrEqual(0);
    expect(despues.y).toBeLessThan(900 - 100);
    expect(despues.x).toBe(antes.x);
    await sinDesbordeHorizontal(page);
  });

  test('los dos diagramas son imágenes con título y descripción', async ({ page }) => {
    await page.goto('/guia');
    for (const nombre of [/Cómo avanza un reclamo/, /Quién hace qué en el equipo/]) {
      const diagrama = page.getByRole('img', { name: nombre });
      await expect(diagrama).toBeVisible();
      expect((await diagrama.locator('desc').textContent())!.length).toBeGreaterThan(80);
    }
  });

  test('reglas de contenido: la queja la presenta la persona y no prometemos un envío real', async ({ page }) => {
    await page.goto('/guia');
    const texto = (await page.getByRole('main').innerText()).toLowerCase();
    for (const prohibido of ['abogad', 'presentamos tu queja', 'anthropic']) expect(texto).not.toContain(prohibido);
    expect(texto).toContain('quien la presenta eres tú');
    expect(texto).toContain('buzón de prueba');
  });

  test('se llega a la guía desde el pie y desde «Cómo funciona»', async ({ page }) => {
    await page.goto('/como-funciona');
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Guía' })).toHaveAttribute('href', '/guia');
    await page.getByRole('main').getByRole('link', { name: 'Ver la guía completa' }).click();
    await expect(page).toHaveURL(/\/guia$/);
  });
});

test.describe('Accesibilidad', () => {
  for (const [ancho, alto] of [[375, 812], [1440, 900]] as const) {
    for (const esquema of ['light', 'dark'] as const) {
      test(`axe WCAG A/AA sin infracciones en /, /app y /guia (${ancho} px, ${esquema})`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto });
        await page.emulateMedia({ colorScheme: esquema });
        for (const ruta of ['/', '/app', '/guia']) {
          await page.goto(ruta);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), ruta).toEqual([]);
        }
      });
    }
  }
});
