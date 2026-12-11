// Corte C3 · pantalla de aprobación (docs/spec/v2/01-flujo.md §3, 02-ui-responsiva.md §3 y EV-20/21/24,
// 10-cambios-de-revision.md R5 · EV-113 y R19). Casos sin persona y país sin certeza: los da un doble
// sobre la lectura del caso (`page.route`), porque hoy solo `POST /api/casos` crea casos y siempre con persona.
import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import type { Caso, Clasificacion } from '@/contracts';
import { PERSONA, casoListo } from './apoyo/caso';

const CLAVE_PERSONA = 'reclamo-listo:persona';
const TITULO = 'Tu reclamo está listo. Revísalo.';
const ENVIADO = 'Listo. Tu reclamo fue enviado.';
const CAPTURAS = 'docs/capturas/v2-c3';

type Esquema = 'light' | 'dark';
const NOMBRE_ESQUEMA: Record<Esquema, string> = { light: 'claro', dark: 'oscuro' };

const botonAprobar = (page: Page) => page.getByRole('button', { name: 'Aprobar y enviar' });

/** La lectura del caso llega con estos cambios (por defecto, sin persona: un caso de la entrada única). */
async function doblarLectura(page: Page, id: string, cambios: Partial<Caso> = { persona: null }): Promise<void> {
  await page.route(u => u.pathname === `/api/casos/${id}`, async route => {
    if (route.request().method() !== 'GET') return route.fallback();
    const respuesta = await route.fetch();
    const cuerpo = (await respuesta.json()) as { caso: Caso };
    await route.fulfill({ response: respuesta, json: { ...cuerpo, caso: { ...cuerpo.caso, ...cambios } } });
  });
}

function registrarAprobar(page: Page): Request[] {
  const vistas: Request[] = [];
  page.on('request', r => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/aprobar')) vistas.push(r);
  });
  return vistas;
}

async function abrirAprobacion(page: Page, id: string): Promise<void> {
  await page.goto(`/caso/${id}`);
  await expect(page.getByRole('heading', { name: TITULO })).toBeVisible({ timeout: 30_000 });
}

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, 'EV-20: sin scroll horizontal').toBeLessThanOrEqual(clientWidth);
}

/** Controles interactivos visibles de la pantalla que miden menos de 44 × 44 px (EV-24). */
async function controlesChicos(page: Page): Promise<string[]> {
  return page.locator('main').evaluate(raiz =>
    Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, summary'))
      .filter(el => el.offsetParent !== null && !el.classList.contains('sr-only'))
      .map(el => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
}

async function infraccionesSerias(page: Page): Promise<string[]> {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return r.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} · ${n.target.join(' ')}: ${n.failureSummary ?? ''}`));
}

test.describe('Aprobación · nombre, correo y un botón', () => {
  test.describe.configure({ timeout: 150_000 });

  test('EV-11 · primera visita: el botón dice qué falta, la firma se llena en vivo y se envía persona', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    const aprobaciones = registrarAprobar(page);
    await abrirAprobacion(page, id);

    const nombre = page.getByLabel('Tu nombre');
    const correo = page.getByLabel('Tu correo');
    await expect(nombre).toHaveValue('');
    await expect(nombre).toHaveAttribute('autocomplete', 'name');
    await expect(correo).toHaveAttribute('autocomplete', 'email');
    await expect(correo).toHaveAttribute('type', 'email');
    await expect(page.getByText('Te toca a ti').first()).toBeVisible();

    await expect(botonAprobar(page)).toHaveCount(1); // un solo botón principal en la página
    await expect(botonAprobar(page)).toBeDisabled();
    await expect(page.getByText('Te falta: tu nombre y tu correo.')).toBeVisible();
    const firma = page.locator('[data-firma]');
    await expect(firma).toHaveText('[Tu nombre]');

    await nombre.fill(PERSONA.nombre);
    await expect(firma).toContainText(PERSONA.nombre);
    await expect(page.getByText('Te falta: tu correo.')).toBeVisible();
    await correo.fill('mariana@');
    await expect(page.getByText('Te falta: un correo válido.')).toBeVisible();
    await expect(botonAprobar(page)).toBeDisabled();
    await correo.fill(PERSONA.correo);
    await expect(firma).toContainText(PERSONA.correo);
    await expect(page.getByText(/^Enviaremos la carta con tu ticket adjunto\./)).toBeVisible();
    await sinDesbordeHorizontal(page);

    await botonAprobar(page).click();
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 20_000 });
    expect(aprobaciones).toHaveLength(1);
    expect(aprobaciones[0]?.postDataJSON()).toEqual({ cartaVersion: 1, persona: PERSONA });
    // Quedan recordados en este navegador para la próxima vez.
    const guardada = await page.evaluate(clave => localStorage.getItem(clave), CLAVE_PERSONA);
    expect(JSON.parse(guardada ?? 'null')).toEqual(PERSONA);
  });

  test('R19 · con nombre y correo recordados, la aprobación es un solo toque', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    await page.addInitScript(([clave, persona]) => {
      localStorage.setItem(clave, persona);
      const w = window as unknown as { __toques: number };
      w.__toques = 0;
      document.addEventListener('pointerdown', () => { w.__toques += 1; }, true);
    }, [CLAVE_PERSONA, JSON.stringify(PERSONA)] as const);
    const aprobaciones = registrarAprobar(page);
    await abrirAprobacion(page, id);

    await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);
    await expect(page.getByLabel('Tu correo')).toHaveValue(PERSONA.correo);
    await expect(page.locator('[data-firma]')).toContainText(PERSONA.nombre);
    await expect(botonAprobar(page)).toBeEnabled();

    await botonAprobar(page).click();
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => (window as unknown as { __toques: number }).__toques), 'toques en la aprobación').toBe(1);
    expect(aprobaciones[0]?.postDataJSON()).toEqual({ cartaVersion: 1, persona: PERSONA });
  });

  test('EV-113 · si el servidor responde 422 FALTA_PERSONA, se muestra en el formulario y nada se envía', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    await page.route(u => u.pathname === `/api/casos/${id}/aprobar`, route => route.fulfill({
      status: 422,
      json: { error: { codigo: 'FALTA_PERSONA', mensaje: 'Falta tu nombre y correo para enviar el reclamo.' } },
    }));
    await abrirAprobacion(page, id);
    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    await page.getByLabel('Tu correo').fill(PERSONA.correo);
    await botonAprobar(page).click();

    const tarjeta = page.getByRole('region', { name: 'Te toca a ti' });
    await expect(tarjeta.getByRole('alert')).toHaveText('Falta tu nombre y correo para enviar el reclamo.');
    await expect(botonAprobar(page)).toBeEnabled(); // se puede volver a intentar
    await expect(page.getByRole('heading', { name: TITULO })).toBeVisible();
  });

  test('R5 · un caso que ya trae persona no la pide y aprueba con { cartaVersion }', async ({ page }) => {
    const { id } = await casoListo(page.request);
    const aprobaciones = registrarAprobar(page);
    await abrirAprobacion(page, id);
    await expect(page.getByLabel('Tu nombre')).toHaveCount(0);
    await expect(page.getByLabel('Tu correo')).toHaveCount(0);
    await expect(page.locator('[data-firma]')).toContainText(PERSONA.nombre);
    await expect(page.getByText(/^Va firmada por/)).toContainText(PERSONA.nombre);
    await botonAprobar(page).click();
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 20_000 });
    expect(aprobaciones[0]?.postDataJSON()).toEqual({ cartaVersion: 1 });
  });

  test('país sin certeza: «Cambiar a Chile» envía respuestas.pais a la ruta de datos', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    const clasificacion: Clasificacion = {
      tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'zona_horaria', senales: [], resumen: 'Ticket de Coppel',
    };
    await doblarLectura(page, id, { clasificacion });
    const pedidos: unknown[] = [];
    let respuestas = 0;
    await page.route(u => u.pathname === `/api/casos/${id}/datos`, async route => {
      pedidos.push(route.request().postDataJSON());
      respuestas += 1;
      // Doble de C2a: la primera vez, versión vieja (409); la segunda, acepta y devuelve el caso.
      if (respuestas === 1) {
        await route.fulfill({ status: 409, json: { error: { codigo: 'ESTADO_INVALIDO', mensaje: 'Este reclamo todavía no está listo para ese paso.' } } });
      } else {
        await route.fulfill({ status: 200, json: { caso: { ...caso, clasificacion: { ...clasificacion, paisOrigen: 'documento' } } } });
      }
    });
    await abrirAprobacion(page, id);

    await expect(page.getByText('Preparamos tu reclamo con la ley de México. ¿Compraste en Chile?')).toBeVisible();
    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Este reclamo todavía no está listo para ese paso.' })).toBeVisible();
    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    await expect.poll(() => pedidos.length).toBe(2);
    expect(pedidos[1]).toEqual({ respuestas: { pais: 'CL' }, versionEsperada: 0 });
  });

  test('país leído del documento: no se ofrece cambiarlo', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await abrirAprobacion(page, id);
    await expect(page.getByRole('button', { name: /^Cambiar a / })).toHaveCount(0);
  });

  test('Editar la carta: cambia los dos párrafos, envía la versión vista y el sello dice «Editada por ti»', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    const carta = caso.carta!;
    const nuevoHecho = 'El 7 de diciembre la pantalla dejó de encender y no volvió a funcionar.';
    const pedidos: unknown[] = [];
    await page.route(u => u.pathname === `/api/casos/${id}/carta`, async route => {
      pedidos.push(route.request().postDataJSON());
      const editada = { ...carta, parrafoFalla: nuevoHecho, version: carta.version + 1, editadaPorLaPersona: true };
      await route.fulfill({ status: 200, json: { caso: { ...caso, carta: editada } } });
    });
    await abrirAprobacion(page, id);

    await page.getByRole('button', { name: 'Editar la carta' }).click();
    await expect(page.getByLabel('Lo que pasó')).toHaveValue(carta.parrafoFalla);
    await expect(page.getByLabel('Lo que pides')).toHaveValue(carta.parrafoPeticion);
    await expect(botonAprobar(page)).toBeDisabled(); // no se aprueba con cambios a medio guardar
    await expect(page.getByText('Guarda o cancela tus cambios para enviar.')).toBeVisible();

    await page.getByLabel('Lo que pasó').fill(nuevoHecho);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByLabel('Lo que pasó')).toHaveCount(0);
    expect(pedidos).toEqual([{ hechos: nuevoHecho, peticion: carta.parrafoPeticion, cartaVersion: carta.version }]);
    await expect(page.locator('article[data-theme="light"]')).toContainText(nuevoHecho);
    await expect(page.getByText(/Editada por ti/)).toBeVisible();
    await expect(botonAprobar(page)).toBeEnabled();
  });

  test('EV-129 · editar con una versión vieja: 409, «La carta cambió. Recárgala.» y la carta no cambia', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    await page.route(u => u.pathname === `/api/casos/${id}/carta`, route => route.fulfill({
      status: 409,
      json: { error: { codigo: 'ESTADO_INVALIDO', mensaje: 'Este reclamo todavía no está listo para ese paso.' } },
    }));
    await abrirAprobacion(page, id);
    await page.getByRole('button', { name: 'Editar la carta' }).click();
    await page.getByLabel('Lo que pasó').fill('Otro texto que la persona escribió.');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page.getByRole('alert').filter({ hasText: 'La carta cambió. Recárgala.' })).toBeVisible();
    await expect(page.locator('article[data-theme="light"]')).toContainText(caso.carta!.parrafoFalla);
    await page.getByRole('button', { name: 'Recargar la carta' }).click();
    await expect(page.getByLabel('Lo que pasó')).toHaveCount(0);
    await expect(page.locator('article[data-theme="light"]')).toContainText(caso.carta!.parrafoFalla);
  });

  test('EV-21 · a 1280 px, carta y panel lado a lado y «Aprobar y enviar» sin scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    await abrirAprobacion(page, id);

    const hoja = page.locator('article[data-theme="light"]');
    const tarjeta = page.getByRole('region', { name: 'Te toca a ti' });
    const [h, t] = [await hoja.boundingBox(), await tarjeta.boundingBox()];
    expect(h && t && h.x + h.width <= t.x, 'la carta a la izquierda del panel').toBe(true);
    await expect(botonAprobar(page)).toHaveCount(1);
    await expect(botonAprobar(page)).toBeInViewport();
    // «Lo que entendimos» y «Lo que dice la ley» van abiertos en escritorio; «A dónde va», plegado.
    await expect(page.getByRole('link', { name: '¿Algo está mal? Empieza de nuevo' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver la ley' }).first()).toBeVisible();
    await expect(page.locator('details[data-plegable="titulo-canal"]')).not.toHaveAttribute('open');
  });

  test('celular: «Aprobar y enviar» queda fijo abajo mientras se lee la carta', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const { id } = await casoListo(page.request);
    await abrirAprobacion(page, id);
    await expect(botonAprobar(page)).toBeInViewport();
    await page.mouse.wheel(0, 600);
    await expect(botonAprobar(page)).toBeInViewport();
  });

  for (const esquema of ['light', 'dark'] as const) {
    for (const ancho of [375, 1280] as const) {
      test(`axe, áreas táctiles y captura · ${ancho} px en ${NOMBRE_ESQUEMA[esquema]}`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: ancho === 375 ? 812 : 900 });
        await page.emulateMedia({ colorScheme: esquema });
        const { id } = await casoListo(page.request);
        await doblarLectura(page, id);
        await abrirAprobacion(page, id);
        await expect(page.locator('article[data-theme="light"]')).toBeVisible();
        await expect(page.locator('article[data-theme="light"]').evaluate(el => getComputedStyle(el).backgroundColor))
          .resolves.toBe('rgb(255, 255, 255)'); // la hoja es blanca también en oscuro

        await sinDesbordeHorizontal(page);
        expect(await controlesChicos(page), 'EV-24: 44 px o más').toEqual([]);
        expect(await infraccionesSerias(page), `axe en ${esquema}`).toEqual([]);

        mkdirSync(CAPTURAS, { recursive: true });
        await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }); // indicador de desarrollo
        const nombre = `${CAPTURAS}/aprobacion-${ancho}-${NOMBRE_ESQUEMA[esquema]}`;
        // Lo que se ve al abrir: en celular, la barra fija de «Aprobar y enviar» abajo.
        await page.screenshot({ path: `${nombre}-ventana.jpg`, quality: 80 });
        // Página completa: los elementos fijos van en su lugar del flujo para que no queden a media página.
        await page.addStyleTag({ content: '.sticky { position: static !important; }' });
        await page.screenshot({ path: `${nombre}.jpg`, fullPage: true, quality: 80 });
      });
    }
  }
});
