// Corte C1 · marca y marco. Escenarios de docs/spec/v2/03-marca-en-app.md (EV-30 a EV-36)
// y del marco común de docs/spec/v2/02-ui-responsiva.md (EV-20, EV-23, EV-24), en claro y en oscuro.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { aprobacion, aprobar, casoListo, crearCaso } from './apoyo/caso';

type Esquema = 'light' | 'dark';
const ESQUEMAS: readonly Esquema[] = ['light', 'dark'];

const NOTA_DEMO = 'Versión de demostración: los correos van a un buzón de prueba, no a las empresas.';
const AVISO_CORTO = 'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.';

/** Colores del libro de marca, como los devuelve getComputedStyle. */
const FONDO = { light: 'rgb(246, 241, 231)', dark: 'rgb(22, 19, 15)' } as const;
const PRIMARIO = { light: 'rgb(27, 26, 23)', dark: 'rgb(244, 238, 227)' } as const;
const BLANCO = 'rgb(255, 255, 255)';

const PAGINAS_PROPIAS = ['/como-funciona', '/privacidad'] as const;
const PAGINAS_CON_MARCO = ['/', ...PAGINAS_PROPIAS] as const;
// La landing (/) lleva su propio marco, sin barra lateral ni pestañas (tests/e2e/guia.spec.ts): la barra es de la app.
const PAGINAS_CON_BARRA: readonly string[] = ['/app'];

/** El encabezado del marco: la fila de arriba en celular y la barra lateral desde 1024 px. */
const marco = (page: Page) =>
  page.getByRole('banner').filter({ has: page.getByRole('link', { name: 'Reclamo Listo, inicio' }) });

/** La navegación de tres destinos: barra de pestañas en celular, barra lateral en escritorio. */
const principal = (page: Page) => page.getByRole('navigation', { name: 'Principal' });
const DESTINOS = [['Inicio', '/'], ['Mis casos', '/mis-casos'], ['Equipo', '/como-funciona']] as const;

async function abrir(page: Page, ruta: string, esquema: Esquema): Promise<void> {
  await page.emulateMedia({ colorScheme: esquema });
  await page.goto(ruta);
  await expect(marco(page)).toBeVisible();
}

const estilo = (page: Page, selector: string, propiedad: string) =>
  page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), propiedad);

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, 'EV-20: sin scroll horizontal').toBeLessThanOrEqual(clientWidth);
}

async function sinInfraccionesDeContraste(page: Page, donde: string): Promise<void> {
  const r = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  const detalle = r.violations.flatMap(v => v.nodes.map(n => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`));
  expect(detalle, `EV-33: contraste AA en ${donde}`).toEqual([]);
}

/** Controles interactivos más chicos que 44 × 44 px dentro del selector. */
async function controlesChicos(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll(raices =>
    raices.flatMap(raiz =>
      Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, summary'))
        .filter(el => el.offsetParent !== null && !el.classList.contains('sr-only'))
        .map(el => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 44 || r.height < 44)
        .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`),
    ),
  );
}

test.describe('Marca · tokens y modo oscuro', () => {
  for (const esquema of ESQUEMAS) {
    test(`EV-30 · fondo y botón principal en ${esquema}`, async ({ page }) => {
      await abrir(page, '/como-funciona', esquema);
      expect(await estilo(page, 'body', 'background-color')).toBe(FONDO[esquema]);
      const principal = page.getByRole('link', { name: 'Empezar con una foto' });
      await expect(principal).toBeVisible();
      expect(await principal.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(PRIMARIO[esquema]);
    });
  }

  test('EV-31 · sin interruptor de tema ni preferencia guardada', async ({ page, context }) => {
    for (const ruta of PAGINAS_CON_MARCO) {
      await abrir(page, ruta, 'dark');
      await expect(page.getByRole('switch')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /tema|modo oscuro|modo claro/i })).toHaveCount(0);
      expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
      const claves = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
      expect(claves.filter(c => /theme|tema|scheme|oscuro/i.test(c))).toEqual([]);
    }
    const cookies = await context.cookies();
    expect(cookies.filter(c => /theme|tema|scheme/i.test(c.name))).toEqual([]);
  });

  test('EV-30 · meta color-scheme y theme-color para los dos modos', async ({ page }) => {
    await abrir(page, '/', 'light');
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
    const temas = await page.locator('meta[name="theme-color"]').evaluateAll(ms =>
      ms.map(m => `${m.getAttribute('media')} ${m.getAttribute('content')}`),
    );
    expect(temas).toEqual(
      expect.arrayContaining(['(prefers-color-scheme: light) #F6F1E7', '(prefers-color-scheme: dark) #16130F']),
    );
  });

  test('EV-34 · títulos en Instrument Serif, texto en Figtree, sin pedir nada a Google Fonts', async ({ page }) => {
    const aGoogle: string[] = [];
    page.on('request', r => {
      if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) aGoogle.push(r.url());
    });
    await abrir(page, '/como-funciona', 'light');
    await page.evaluate(() => document.fonts.ready);
    const titulo = await estilo(page, 'h1', 'font-family');
    const cuerpo = await estilo(page, 'body', 'font-family');
    expect(titulo).toMatch(/Instrument.Serif/);
    expect(cuerpo).toMatch(/Figtree/);
    // Que la familia se haya cargado de verdad, no solo que esté declarada.
    const cargadas = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family));
    expect(cargadas.some(f => /Instrument.Serif/.test(f)), cargadas.join(', ')).toBe(true);
    expect(cargadas.some(f => /Figtree/.test(f)), cargadas.join(', ')).toBe(true);
    expect(aGoogle, 'ninguna petición a Google Fonts en tiempo de ejecución').toEqual([]);
  });

  test('EV-36 · el favicon nuevo está declarado y se sirve', async ({ page, request }) => {
    await abrir(page, '/', 'light');
    await expect(page.locator('link[rel="icon"][href^="/icono.svg"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"][href^="/apple-icon.png"]')).toHaveCount(1);
    const icono = await request.get('/icono.svg');
    expect(icono.status()).toBe(200);
    expect(icono.headers()['content-type']).toContain('image/svg+xml');
    expect(await icono.text()).toContain('#FF7A59');
    expect((await request.get('/apple-icon.png')).status()).toBe(200);
  });
});

test.describe('Marco común', () => {
  for (const ancho of [375, 1280] as const) {
    test.describe(`a ${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 900 } });

      for (const ruta of PAGINAS_CON_BARRA) {
        test(`EV-23 y EV-20 · ${ruta}`, async ({ page }) => {
          await abrir(page, ruta, 'light');
          const banner = marco(page);
          await expect(banner.getByRole('link', { name: 'Reclamo Listo, inicio' })).toBeVisible();
          // Una sola navegación a la vista, con los tres destinos de la decisión 3.
          const enEscritorio = ancho >= 1024;
          await expect(principal(page)).toHaveCount(1);
          for (const [nombre, href] of DESTINOS) {
            const enlace = principal(page).getByRole('link', { name: nombre, exact: true });
            await expect(enlace).toBeVisible();
            await expect(enlace).toHaveAttribute('href', href);
            if (href === ruta) await expect(enlace).toHaveAttribute('aria-current', 'page');
            else await expect(enlace).not.toHaveAttribute('aria-current', /.*/);
          }
          // Escritorio: la navegación vive en la barra lateral. Celular: fija abajo, a todo el ancho.
          const caja = (await principal(page).boundingBox())!;
          if (enEscritorio) {
            await expect(banner.getByRole('navigation', { name: 'Principal' })).toBeVisible();
            expect(await banner.evaluate(el => el.getBoundingClientRect().width), 'barra lateral de 260 px').toBe(260);
          } else {
            expect(Math.round(caja.width)).toBe(ancho);
            expect(Math.round(caja.y + caja.height), 'pegada al borde de abajo').toBe(812);
          }
          // «Nuevo reclamo»: solo en la barra lateral, y secundario. La landing, donde no va, ya no lleva barra.
          const nuevo = banner.getByRole('link', { name: 'Nuevo reclamo' });
          await expect(nuevo).toBeVisible({ visible: enEscritorio });
          if (enEscritorio) {
            expect(await nuevo.evaluate(el => getComputedStyle(el).backgroundColor), 'no es el botón principal').not.toBe(PRIMARIO.light);
          }

          const pie = page.getByRole('contentinfo');
          await expect(pie.getByRole('link', { name: 'Cómo funciona' })).toHaveAttribute('href', '/como-funciona');
          await expect(pie.getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad');
          await expect(pie.getByText(NOTA_DEMO)).toBeVisible();
          await expect(pie.getByText(AVISO_CORTO)).toBeVisible();

          const main = (await page.getByRole('main').boundingBox())!;
          expect(main.width, 'ancho máximo del contenido: 1120 px').toBeLessThanOrEqual(1120);
          if (enEscritorio) expect(main.x, 'el contenido no queda bajo la barra lateral').toBeGreaterThanOrEqual(260);
          await sinDesbordeHorizontal(page);
        });
      }

      test('EV-24 · controles del marco y de las páginas de contenido de 44 px o más', async ({ page }) => {
        for (const ruta of PAGINAS_PROPIAS) {
          await abrir(page, ruta, 'light');
          expect(await controlesChicos(page, 'header, footer, main, nav'), ruta).toEqual([]);
        }
        await abrir(page, '/', 'light');
        expect(await controlesChicos(page, 'header, footer, nav'), 'marco en el inicio').toEqual([]);
      });
    });
  }

  test('el pie va en una fila en escritorio y en una columna en celular', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await abrir(page, '/privacidad', 'light');
    const pie = page.getByRole('contentinfo');
    const enlace = await pie.getByRole('link', { name: 'Privacidad' }).boundingBox();
    const nota = await pie.getByText(NOTA_DEMO).boundingBox();
    expect(nota!.x, 'escritorio: la nota queda a la derecha de los enlaces').toBeGreaterThan(enlace!.x + enlace!.width);

    await page.setViewportSize({ width: 375, height: 812 });
    const enlaceC = await pie.getByRole('link', { name: 'Privacidad' }).boundingBox();
    const notaC = await pie.getByText(NOTA_DEMO).boundingBox();
    expect(notaC!.y, 'celular: la nota va debajo de los enlaces').toBeGreaterThan(enlaceC!.y);
  });

  test('«Saltar al contenido» es lo primero que toma el foco', async ({ page }) => {
    await abrir(page, '/como-funciona', 'light');
    await page.keyboard.press('Tab');
    const salto = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(salto).toBeFocused();
    await expect(salto).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#contenido')).toBeFocused();
  });

  test('riel de 76 px entre 1024 y 1279 px, con «Nuevo reclamo» redondo y con nombre', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await abrir(page, '/mis-casos', 'light');
    expect(await marco(page).evaluate(el => el.getBoundingClientRect().width)).toBe(76);
    for (const [nombre] of DESTINOS) {
      await expect(principal(page).getByRole('link', { name: nombre, exact: true })).toBeVisible();
    }
    const nuevo = (await marco(page).getByRole('link', { name: 'Nuevo reclamo' }).boundingBox())!;
    expect([Math.round(nuevo.width), Math.round(nuevo.height)]).toEqual([44, 44]);
    expect(await controlesChicos(page, 'header'), 'riel').toEqual([]);
    expect((await page.getByRole('main').boundingBox())!.x).toBeGreaterThanOrEqual(76);
    await sinDesbordeHorizontal(page);
  });

  test('las páginas de contenido usan el marco de la landing: sin barra lateral ni pestañas', async ({ page }) => {
    for (const ruta of ['/guia', ...PAGINAS_PROPIAS]) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await abrir(page, ruta, 'light');
      await expect(page.getByRole('navigation', { name: 'Principal' }), ruta).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'Accesos' }), ruta).toBeVisible();
      expect((await page.getByRole('main').boundingBox())!.x, ruta).toBeLessThan(260);
      await sinDesbordeHorizontal(page);
    }
  });

  test('el foco recorre el marco en orden: salto, encabezado, contenido y pie', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await abrir(page, '/privacidad', 'light');
    const orden = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('a[href]'))
        .filter(a => a.offsetParent !== null || a.classList.contains('sr-only'))
        .map(a => a.getAttribute('aria-label') ?? a.textContent?.trim() ?? ''),
    );
    expect(orden).toEqual([
      'Saltar al contenido', 'Reclamo Listo, inicio', 'Guía', 'Abrir la app',
      'Guía', 'Cómo funciona', 'Privacidad', 'Kit de prueba', 'Código en GitHub', 'Mis casos',
    ]);
  });
});

test.describe('Páginas de contenido', () => {
  test('/como-funciona: tres pasos y lo que no hacemos', async ({ page }) => {
    await abrir(page, '/como-funciona', 'light');
    await expect(page.getByRole('heading', { level: 1, name: 'Cómo funciona' })).toBeVisible();
    for (const paso of ['Subes una foto', 'El equipo prepara todo', 'Tú apruebas']) {
      await expect(page.getByRole('heading', { name: paso })).toBeVisible();
    }
    for (const no of [
      'No leemos tu correo.',
      'No entramos a tus cuentas.',
      'No presentamos nada ante la autoridad: te dejamos el texto y los pasos.',
    ]) {
      await expect(page.getByText(no)).toBeVisible();
    }
  });

  test('/privacidad: plazos, lo que no pedimos y cómo quitar un caso', async ({ page }) => {
    await abrir(page, '/privacidad', 'light');
    await expect(page.getByRole('heading', { level: 1, name: 'Privacidad' })).toBeVisible();
    await expect(page.getByText('14 días', { exact: true })).toBeVisible();
    await expect(page.getByText('45 días', { exact: true })).toBeVisible();
    // R8 de 10-cambios-de-revision.md: el registro de plazos vence 7 días después del último plazo.
    await expect(page.getByText('Hasta 7 días después de que vence el último plazo', { exact: true })).toBeVisible();
    await expect(page.getByText('1 hora', { exact: true })).toBeVisible();
    await expect(page.getByText('30 días')).toHaveCount(0);
    for (const dato of ['CURP, RFC ni RUT', 'Tu domicilio', 'Claves ni contraseñas', 'Datos de tu banco o de tus tarjetas']) {
      await expect(page.getByText(dato, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('heading', { name: 'Cómo quitar un caso de este dispositivo' })).toBeVisible();
    await expect(page.getByText('Tu reclamo no se publica.')).toBeVisible();
    await expect(page.getByText(/un segundo servicio de clasificación, TypeSafe, ve la foto/)).toBeVisible();
  });

  for (const esquema of ESQUEMAS) {
    test(`axe WCAG A/AA sin infracciones en las páginas propias (${esquema})`, async ({ page }) => {
      for (const ruta of PAGINAS_PROPIAS) {
        await abrir(page, ruta, esquema);
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), ruta).toEqual([]);
      }
    });
  }
});

test.describe('Pantallas existentes con la marca nueva', () => {
  test.describe.configure({ mode: 'serial' });
  let api: APIRequestContext;
  let id = '';

  test.beforeAll(async ({ playwright }, info) => {
    info.setTimeout(120_000);
    api = await playwright.request.newContext({ baseURL: info.project.use.baseURL });
    ({ id } = await casoListo(api));
  });

  test('celular: con la barra de «Aprobar y enviar» no hay barra de pestañas (una sola barra fija)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await abrir(page, `/caso/${id}`, 'light');
    const aprobarBoton = page.getByRole('button', { name: 'Aprobar y enviar' });
    await expect(aprobarBoton).toBeInViewport({ ratio: 1 });
    await expect(principal(page)).toBeHidden();
    await expect(marco(page).getByRole('link', { name: 'Volver a Mis casos' })).toHaveAttribute('href', '/mis-casos');
    // La barra de acción queda pegada al borde de abajo, sin otra barra encima ni debajo.
    const caja = (await aprobarBoton.boundingBox())!;
    expect(caja.y + caja.height, 'el botón y su nota ocupan el pie de la pantalla').toBeGreaterThan(812 - 160);
    await sinDesbordeHorizontal(page);
  });

  test.afterAll(async () => {
    await api?.dispose();
  });

  for (const esquema of ESQUEMAS) {
    test(`EV-32 y EV-33 · aprobación en ${esquema}: la carta es blanca y todo se lee`, async ({ page }) => {
      await abrir(page, `/caso/${id}`, esquema);
      await expect(page.getByRole('button', { name: 'Aprobar y enviar' })).toBeVisible();
      const hoja = page.locator('article[data-theme="light"]').first();
      await expect(hoja).toBeVisible();
      expect(await hoja.evaluate(el => getComputedStyle(el).backgroundColor), 'EV-32').toBe(BLANCO);
      const tinta = await hoja.evaluate(el => getComputedStyle(el).color);
      expect(tinta, 'el texto de la carta es tinta, no el claro del modo oscuro').toBe('rgb(27, 26, 23)');
      expect(await estilo(page, 'body', 'background-color')).toBe(FONDO[esquema]);
      await sinInfraccionesDeContraste(page, `aprobación (${esquema})`);
    });
  }

  for (const esquema of ESQUEMAS) {
    test(`EV-33 · inicio en ${esquema}`, async ({ page }) => {
      await abrir(page, '/', esquema);
      await expect(page.getByRole('button', { name: 'Hacer mi reclamo' })).toBeVisible();
      await sinInfraccionesDeContraste(page, `inicio (${esquema})`);
    });
  }

  test('EV-33 · enviado, en claro y en oscuro', async ({ page }) => {
    await aprobacion(await aprobar(api, id));
    for (const esquema of ESQUEMAS) {
      await abrir(page, `/caso/${id}`, esquema);
      await expect(page.getByRole('heading', { level: 1, name: 'Tu carta va en camino.' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Aprobar y enviar' })).toHaveCount(0);
      await sinInfraccionesDeContraste(page, `enviado (${esquema})`);
      // Sin barra de acción, vuelven las pestañas.
      await expect(principal(page).getByRole('link', { name: 'Mis casos', exact: true })).toBeVisible();
      await expect(page.getByRole('contentinfo').getByText(NOTA_DEMO)).toBeVisible();
    }
  });
});

test.describe('EV-33 · el equipo trabajando', () => {
  for (const esquema of ESQUEMAS) {
    test(`contraste de la pantalla del equipo en ${esquema}`, async ({ page, request }) => {
      // Caso recién creado y la corrida retenida: la pantalla queda en «el equipo trabaja» sin carreras.
      const id = await crearCaso(request);
      await page.route('**/api/casos/*/procesar', () => {
        /* sin respuesta: la corrida no avanza mientras se audita */
      });
      await abrir(page, `/caso/${id}`, esquema);
      await expect(page.getByRole('heading', { level: 1, name: 'Tu equipo está en tu caso.' })).toBeVisible();
      await sinInfraccionesDeContraste(page, `equipo (${esquema})`);
    });
  }
});

test.describe('Texto ampliado al 200 % a 375 px (03 §7)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const esquema of ESQUEMAS) {
    test(`sin scroll horizontal y con «Mis casos» a la vista (${esquema})`, async ({ page }) => {
      for (const ruta of PAGINAS_CON_BARRA) {
        await abrir(page, ruta, esquema);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        await sinDesbordeHorizontal(page);
        const misCasos = principal(page).getByRole('link', { name: 'Mis casos', exact: true });
        await expect(misCasos, ruta).toBeInViewport({ ratio: 1 });
        expect(await controlesChicos(page, 'header, footer, nav'), ruta).toEqual([]);
      }
      // La landing no lleva pestañas: «Mis casos» está en el pie, y tampoco se desborda.
      await abrir(page, '/', esquema);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      await sinDesbordeHorizontal(page);
      await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Mis casos' })).toHaveAttribute('href', '/mis-casos');
      expect(await controlesChicos(page, 'header, footer, nav'), '/').toEqual([]);
    });
  }
});
