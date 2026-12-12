// Corte C5 · Mis casos (docs/spec/v2/04-mis-casos.md, EV-40 a EV-49) en claro y en oscuro, a 375 y 1280 px.
// Con CAPTURAS=1 guarda las capturas del PR en test-results/capturas/v2-c5.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { casoListo, crearCaso } from './apoyo/caso';
import { carpetaCapturas } from '../apoyo/capturas';

type Esquema = 'light' | 'dark';
const CLAVE = 'rl.casos.v1';
const VENCIDO = 'caso_vencido_00000000000000';
const MENSAJE = 'Si hay casos con ese correo, te llegan en unos minutos.';

// La navegación ya no cuenta todos los casos (ficha 12: la insignia solo avisa de pendientes, y hoy no hay dato).
const botonMisCasos = (page: Page) =>
  page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /^Mis casos/ });
// Marca 2.0: la lista va en grupos («Te toca a ti», «En curso», «Cerrados»); cada fila es un <li data-caso>.
const filas = (page: Page) => page.getByRole('main').locator('li[data-caso]');

async function guardados(page: Page): Promise<string | null> {
  return page.evaluate(c => window.localStorage.getItem(c), CLAVE);
}

/** Agrega un caso que el servidor ya no tiene, como si hubiera vencido. */
async function sembrarVencido(page: Page): Promise<void> {
  await page.evaluate(([c, id]) => {
    const lista = JSON.parse(window.localStorage.getItem(c!) ?? '[]') as unknown[];
    lista.push({ tipo: 'reclamo', id, titulo: 'Casa Norte', subtipo: 'plazos', guardadoEn: '2026-11-20T15:00:00.000Z' });
    window.localStorage.setItem(c!, JSON.stringify(lista));
  }, [CLAVE, VENCIDO]);
}

async function abrirCaso(page: Page, id: string): Promise<void> {
  // Compile the mutation and summary immediately before this journey so shared-machine
  // dev compilation stays outside the UI assertions.
  expect((await page.request.get('/api/casos/qa-warm/procesar', { timeout: 120_000 })).status()).toBe(405);
  expect((await page.request.get(`/api/publico/casos/${id}`, { timeout: 120_000 })).status()).toBe(200);
  await page.goto(`/caso/${id}`);
  await expect.poll(async () => (await guardados(page)) ?? '', { timeout: 20_000 }).toContain(id);
}

async function sinInfraccionesSerias(page: Page, donde: string): Promise<void> {
  const r = await new AxeBuilder({ page }).analyze();
  const graves = r.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} · ${n.target.join(' ')}`));
  expect(graves, `axe en ${donde}`).toEqual([]);
}

test.describe('Mis casos', () => {
  test('EV-40, EV-41, EV-42 · abrir un caso lo guarda, el contador lo cuenta y no se guarda nada personal', async ({ page, request }) => {
    const id = await crearCaso(request);
    // La barra con «Mis casos» es de la app; la landing (/) lleva su propio encabezado.
    await page.goto('/app');
    await expect(botonMisCasos(page)).toHaveAccessibleName('Mis casos');
    await abrirCaso(page, id);
    await expect(botonMisCasos(page)).toHaveAccessibleName('Mis casos');

    await page.goto('/mis-casos');
    await expect(filas(page)).toHaveCount(1);
    await expect(filas(page).first()).toContainText('En preparación');
    // Toda la fila abre el caso: el enlace es el título, sin botón «Abrir».
    await expect(filas(page).first().getByRole('link')).toHaveAttribute('href', `/caso/${id}`);

    const texto = (await guardados(page)) ?? '';
    for (const prohibido of ['Mariana', 'Torres', '@', 'example.com', 'monto', 'carta', 'nombre', 'correo']) {
      expect(texto, 'EV-42').not.toContain(prohibido);
    }
    expect(Object.keys(JSON.parse(texto)[0]).sort()).toEqual(['guardadoEn', 'id', 'subtipo', 'tipo', 'titulo']);
  });

  test('Te toca a ti va primero, con borde maíz; un caso vencido se puede quitar (EV-48)', async ({ page, request }) => {
    const { id: listo } = await casoListo(request);
    const nuevo = await crearCaso(request);
    await abrirCaso(page, listo);
    await abrirCaso(page, nuevo); // más reciente, pero no le toca a la persona
    await sembrarVencido(page);

    await page.goto('/mis-casos');
    await expect(filas(page)).toHaveCount(3);
    const primera = filas(page).first();
    await expect(primera).toContainText('Te toca a ti');
    await expect(primera).toHaveClass(/rl-card--turn/);
    await expect(primera).toHaveAttribute('data-caso', listo);
    await expect(page.getByRole('heading', { name: 'Te toca a ti (1)' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'En curso' }).locator('li[data-caso]')).toHaveAttribute('data-caso', nuevo);
    await expect(page.getByRole('list', { name: 'Cerrados' }).locator('li[data-caso]')).toHaveAttribute('data-caso', VENCIDO);

    const vencida = page.locator(`[data-caso="${VENCIDO}"]`);
    await expect(vencida).toContainText('Venció');
    await expect(vencida).toContainText('Este caso ya no está guardado.');
    await vencida.getByRole('button', { name: 'Quitar Casa Norte de este dispositivo' }).click();
    await expect(filas(page)).toHaveCount(2);
    // N5: la fila se fue con su botón; el foco queda en el título de la página, no en <body>.
    await expect(page.getByRole('heading', { level: 1, name: 'Mis casos' })).toBeFocused();
  });

  test('EV-43 · quitar de este dispositivo no borra el caso', async ({ page, request }) => {
    const id = await crearCaso(request);
    await abrirCaso(page, id);
    await page.goto('/mis-casos');
    // N5: el foco sigue a la persona en cada paso; nunca cae en <body>.
    const quitar = page.getByRole('button', { name: 'Quitar casos de este dispositivo' });
    await quitar.click();
    await expect(page.getByText('No se borran del servidor', { exact: false })).toBeVisible();
    await expect(page.getByRole('group', { name: /¿Quitar todos los casos de este dispositivo\?/ })).toBeFocused();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(quitar).toBeFocused();
    await quitar.click();
    await page.getByRole('button', { name: 'Sí, quitarlos de aquí' }).click();
    await expect(page.getByRole('heading', { name: 'Todavía no tienes casos en este dispositivo.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Mis casos' })).toBeFocused();
    await expect(page.getByRole('main').getByRole('link', { name: 'Nuevo caso' }).first()).toBeVisible();
    expect(await guardados(page)).toBeNull();
    expect((await request.get(`/api/casos/${id}`)).status()).toBe(200);
  });

  test('Envíame mis enlaces · siempre el mismo mensaje y el mismo 202', async ({ page, request }) => {
    await page.goto('/mis-casos');
    await expect(page.getByText('Encuentra los casos que hiciste desde el 11 de diciembre', { exact: false })).toBeVisible();
    await page.getByLabel('Tu correo').fill('nadie@example.com');
    const respuesta = page.waitForResponse('**/api/mis-enlaces');
    await page.getByRole('button', { name: 'Envíame mis enlaces' }).click();
    expect((await respuesta).status()).toBe(202);
    await expect(page.getByRole('status').filter({ hasText: MENSAJE })).toBeVisible();

    for (const correo of ['mariana@example.com', 'sin-casos@example.com', 'mal escrito']) {
      const r = await request.post('/api/mis-enlaces', { data: { correo } });
      expect(r.status()).toBe(202);
      expect(await r.text()).toBe('{"ok":true}');
    }
  });

  test('Envíame mis enlaces · un correo mal escrito no se envía: el campo lo dice y recibe el foco (N4)', async ({ page }) => {
    await page.goto('/mis-casos');
    let pedidos = 0;
    page.on('request', r => { if (r.url().includes('/api/mis-enlaces')) pedidos += 1; });
    const campo = page.getByLabel('Tu correo');
    await campo.fill('mal escrito');
    await page.getByRole('button', { name: 'Envíame mis enlaces' }).click();

    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toBeFocused();
    await expect(campo).toHaveAccessibleDescription(/Escribe un correo válido, por ejemplo nombre@correo\.com\./);
    await expect(page.getByText(MENSAJE)).toHaveCount(0);
    expect(pedidos).toBe(0);

    // Al corregirlo, el error se va y el envío sale como siempre.
    await campo.fill('nadie@example.com');
    await expect(campo).not.toHaveAttribute('aria-invalid', 'true');
    const respuesta = page.waitForResponse('**/api/mis-enlaces');
    await campo.press('Enter');
    expect((await respuesta).status()).toBe(202);
    await expect(page.getByRole('status').filter({ hasText: MENSAJE })).toBeVisible();
  });

  test('Este navegador no guarda la lista: lo explica', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('bloqueado', 'SecurityError'); };
    });
    await page.goto('/mis-casos');
    await expect(page.getByText('Este navegador no guarda la lista. Usa «Envíame mis enlaces».')).toBeVisible();
  });

  test('EV-49 · las páginas de caso no se indexan y no mandan Referer', async ({ page, request }) => {
    const id = await crearCaso(request);
    const r = await request.get(`/caso/${id}`);
    expect(r.headers()['x-robots-tag']).toContain('noindex');
    expect(r.headers()['referrer-policy']).toBe('no-referrer');
    await page.goto(`/caso/${id}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
  });

  for (const esquema of ['light', 'dark'] as const satisfies readonly Esquema[]) {
    for (const ancho of [375, 1280]) {
      test(`axe y capturas · ${ancho} px en ${esquema === 'light' ? 'claro' : 'oscuro'}`, async ({ page, request }) => {
        await page.setViewportSize({ width: ancho, height: ancho < 600 ? 844 : 900 });
        await page.emulateMedia({ colorScheme: esquema });
        const { id } = await casoListo(request);
        await abrirCaso(page, id);
        await abrirCaso(page, await crearCaso(request));
        await sembrarVencido(page);
        await page.goto('/mis-casos');
        await expect(filas(page)).toHaveCount(3);
        await expect(page.getByText('Revisando…')).toHaveCount(0);

        const { scrollWidth, clientWidth } = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
        }));
        expect(scrollWidth, 'sin scroll horizontal').toBeLessThanOrEqual(clientWidth);
        // Sin cabecera de columnas: los grupos ordenan la lista en los dos anchos.
        await expect(page.getByText('Qué sigue', { exact: true })).toHaveCount(0);
        for (const grupo of ['Te toca a ti (1)', 'En curso', 'Cerrados']) {
          await expect(page.getByRole('heading', { name: grupo, exact: true })).toBeVisible();
        }

        await sinInfraccionesSerias(page, `/mis-casos ${ancho} ${esquema}`);
        if (process.env.CAPTURAS === '1') {
          // El indicador de `next dev` no es parte de la página.
          await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
          await page.screenshot({
            path: `${carpetaCapturas('v2-c5')}/mis-casos-${ancho}-${esquema === 'light' ? 'claro' : 'oscuro'}.jpg`,
            fullPage: true, type: 'jpeg', quality: 80,
          });
        }
      });
    }
  }
});
