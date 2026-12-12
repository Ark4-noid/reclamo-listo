// Corte C4a · pantallas de reclamo en la marca nueva y en dos anchos: equipo, enviado, seguimiento, escalado y error.
// docs/spec/v2/02-ui-responsiva.md (§3 y EV-20, EV-24, EV-25, EV-26) y el boceto aprobado (pantallas 4, 6, 7, 8 y 20).
// Con CAPTURAS=1 guarda las capturas de cada pantalla a 375 y 1280 px, en claro y en oscuro, en test-results/capturas/v2-c4a.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';
import { BUZON_DEMO, aprobacion, aprobar, casoListo, crearCaso, responder } from './apoyo/caso';
import { carpetaCapturas } from '../apoyo/capturas';

type Esquema = 'light' | 'dark';
const ESQUEMAS: readonly Esquema[] = ['light', 'dark'];
const CELULAR = { width: 375, height: 812 };
const ESCRITORIO = { width: 1280, height: 900 };
// Desde 1280 px el marco pone una barra lateral de 260 px: el contenido se centra en lo que queda.
const BARRA_LATERAL = 260;
const CAPTURAS = process.env.CAPTURAS === '1';

const MOTIVO_ERROR = 'No pudimos leer la fecha en tu ticket. Sube otra foto, con buena luz y sin reflejos.';

async function abrir(page: Page, ruta: string, esquema: Esquema): Promise<void> {
  await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
  await page.goto(ruta);
}

async function sinDesbordeHorizontal(page: Page, donde: string): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `EV-20: sin scroll horizontal en ${donde}`).toBeLessThanOrEqual(clientWidth);
}

/** EV-24: controles visibles de la página de menos de 44 × 44 px. */
async function controlesChicos(page: Page): Promise<string[]> {
  return page.locator('body').evaluate(raiz =>
    Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, summary'))
      .filter(el => el.offsetParent !== null && !el.classList.contains('sr-only'))
      .map(el => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
}

async function sinInfraccionesAxe(page: Page, donde: string): Promise<void> {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const graves = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), `axe en ${donde}`).toEqual([]);
}

/** Lo que se comprueba en cada pantalla, en cada ancho y esquema: marco único, axe, desborde, áreas táctiles y captura. */
async function revisar(page: Page, pantalla: string, esquema: Esquema): Promise<void> {
  const ancho = page.viewportSize()!.width;
  const donde = `${pantalla} a ${ancho} px (${esquema})`;
  // El subencabezado del caso se une al marco: un solo banner en la página.
  await expect(page.getByRole('banner'), `un solo encabezado en ${donde}`).toHaveCount(1);
  await sinInfraccionesAxe(page, donde);
  expect(await saltosDeTitulos(page), `jerarquía de títulos en ${donde}`).toEqual([]);
  if (ancho <= 375) {
    await sinDesbordeHorizontal(page, donde);
    expect(await controlesChicos(page), `EV-24 en ${donde}`).toEqual([]);
  }
  if (CAPTURAS) {
    await page.screenshot({
      path: `${carpetaCapturas('v2-c4a')}/${pantalla}-${ancho}-${esquema === 'light' ? 'claro' : 'oscuro'}.jpg`,
      fullPage: true,
      type: 'jpeg',
      quality: 80,
      // El indicador del servidor de desarrollo de Next no es parte de la pantalla.
      style: 'nextjs-portal { display: none !important; }',
    });
  }
}

const caja = async (page: Page, selector: ReturnType<Page['locator']>) => {
  const b = await selector.boundingBox();
  if (!b) throw new Error('El elemento no tiene caja');
  return b;
};

/**
 * El servidor de pruebas corre con FOLLOWUP_SECONDS=15: a los 15 s el caso pasa solo a «toca seguimiento».
 * Para revisar la pantalla de enviado con calma, la lectura se deja en `enviado` con el recordatorio a 5 días.
 * Solo se toca ese estado: cuando el caso se escala de verdad, la lectura pasa sin cambios.
 */
async function mantenerEnviado(page: Page, id: string): Promise<void> {
  await page.route(`**/api/casos/${id}?*`, async (route: Route) => {
    const real = await route.fetch();
    const cuerpo = await real.json();
    if (cuerpo.caso?.estado === 'toca_seguimiento' || cuerpo.caso?.estado === 'enviado') {
      cuerpo.caso.estado = 'enviado';
      cuerpo.caso.seguimiento.programadoPara = new Date(Date.now() + 5 * 86_400_000).toISOString();
    }
    await route.fulfill({ response: real, json: cuerpo });
  });
}

/** Saltos en la jerarquía de títulos de <main> (por ejemplo, de h2 a h4). El primero debe ser h1. */
async function saltosDeTitulos(page: Page): Promise<string[]> {
  return page.locator('main').evaluate(main => {
    const titulos = Array.from(main.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
      .filter(h => h.offsetParent !== null || getComputedStyle(h).position === 'absolute');
    const saltos: string[] = [];
    let anterior = 0;
    for (const h of titulos) {
      const nivel = Number(h.tagName.slice(1));
      if (nivel > anterior + 1) saltos.push(`h${anterior} → h${nivel} «${h.textContent?.trim()}»`);
      anterior = nivel;
    }
    return saltos;
  });
}

/**
 * Texto ampliado al 200 % (WCAG 1.4.4) sin cambiar el ancho de la ventana: duplica el tamaño de letra y el
 * interlineado calculados de cada elemento de <main>, así crecen también los tamaños escritos en px.
 */
async function ampliarTextoAl200(page: Page): Promise<void> {
  await page.locator('main').evaluate(main => {
    const todos = [main, ...Array.from(main.querySelectorAll<HTMLElement>('*'))];
    const medidas = todos.map(el => {
      const e = getComputedStyle(el);
      return { el, letra: parseFloat(e.fontSize), linea: e.lineHeight };
    });
    for (const { el, letra, linea } of medidas) {
      el.style.fontSize = `${letra * 2}px`;
      if (linea.endsWith('px')) el.style.lineHeight = `${parseFloat(linea) * 2}px`;
    }
  });
}

/** Pares de piezas del encabezado de cada tarjeta del equipo que se pisan (avatar, nombre y oficio, chip). */
async function solapesEnTarjetas(page: Page): Promise<string[]> {
  return page.locator('main article.rl-agent > header').evaluateAll(encabezados =>
    encabezados.flatMap(h => {
      // Se mide lo que se dibuja: las líneas de texto (un texto puede salirse de su celda) y los íconos.
      const cajasDe = (raiz: Element): DOMRect[] => {
        const cajas: DOMRect[] = [];
        const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
        for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
          if (!n.textContent?.trim()) continue;
          const rango = document.createRange();
          rango.selectNodeContents(n);
          cajas.push(...Array.from(rango.getClientRects()));
        }
        raiz.querySelectorAll('svg').forEach(svg => cajas.push(svg.getBoundingClientRect()));
        return cajas;
      };
      const piezas = Array.from(h.children).map(el => ({ texto: el.textContent?.trim() || 'avatar', cajas: cajasDe(el) }));
      const pisan = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const solapes: string[] = [];
      for (let i = 0; i < piezas.length; i++) {
        for (let j = i + 1; j < piezas.length; j++) {
          if (piezas[i]!.cajas.some(a => piezas[j]!.cajas.some(b => pisan(a, b)))) {
            solapes.push(`«${piezas[i]!.texto}» se pisa con «${piezas[j]!.texto}»`);
          }
        }
      }
      return solapes;
    }),
  );
}

/** El panel derecho queda fijo al hacer scroll (position: sticky) en escritorio. */
async function esFijo(locator: ReturnType<Page['locator']>): Promise<boolean> {
  return locator.evaluate(el => {
    for (let n: HTMLElement | null = el as HTMLElement; n; n = n.parentElement) {
      if (getComputedStyle(n).position === 'sticky') return true;
    }
    return false;
  });
}

test.describe('C4a · pantallas de reclamo', () => {
  test.describe.configure({ mode: 'serial' });
  let api: APIRequestContext;
  let enviado = '';
  let escalado = '';

  test.beforeAll(async ({ playwright }, info) => {
    info.setTimeout(180_000);
    api = await playwright.request.newContext({ baseURL: info.project.use.baseURL });
    const [a, b] = await Promise.all([casoListo(api), casoListo(api)]);
    enviado = a.id;
    escalado = b.id;
    await aprobacion(await aprobar(api, enviado));
    await aprobacion(await aprobar(api, escalado));
  });

  test.afterAll(async () => {
    await api?.dispose();
  });

  test('El equipo trabaja · celular apilado; escritorio en dos columnas 4/8 con la columna izquierda fija', async ({ page }) => {
    test.setTimeout(120_000);
    const id = await crearCaso(api);
    await page.setViewportSize(ESCRITORIO);
    await abrir(page, `/caso/${id}`, 'light');
    await expect(page.getByRole('heading', { level: 1, name: 'Tu equipo está en tu caso.' })).toBeVisible();
    await expect(page.getByText('En preparación', { exact: true })).toBeVisible();
    for (const paso of ['Contar', 'El equipo trabaja', 'Tú apruebas', 'Enviado']) {
      await expect(page.getByRole('list', { name: 'Pasos de tu reclamo' }).getByText(new RegExp(`^${paso}`))).toBeVisible();
    }
    const nosDiste = page.getByRole('heading', { name: 'Lo que nos diste' });
    await expect(nosDiste).toBeVisible();
    await expect(page.getByRole('list', { name: 'Etapas del equipo' })).toBeVisible();
    const tarjeta = page.locator('article.rl-agent').first();
    await expect(tarjeta).toBeVisible();
    expect((await caja(page, tarjeta)).x, 'las tarjetas van a la derecha').toBeGreaterThan((await caja(page, nosDiste)).x + 200);
    expect(await esFijo(nosDiste), 'la columna izquierda es fija').toBe(true);
    // Con la segunda etapa en curso: una ya terminada a la izquierda y la pareja trabajando a la derecha.
    await expect(page.getByText('Consultando la Ley Federal de Protección al Consumidor')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Etapa 2 · Investigar' })).toBeVisible();
    await revisar(page, 'equipo', 'light');
    // La corrida de prueba dura menos de un minuto: cada vista que falta abre un caso nuevo, aún en el equipo.
    await abrir(page, `/caso/${await crearCaso(api)}`, 'dark');
    await expect(page.getByRole('heading', { name: 'Lo que nos diste' })).toBeVisible();
    await revisar(page, 'equipo', 'dark');

    await page.setViewportSize(CELULAR);
    for (const esquema of ESQUEMAS) {
      await abrir(page, `/caso/${await crearCaso(api)}`, esquema);
      await expect(page.getByRole('heading', { level: 1, name: 'Tu equipo está en tu caso.' })).toBeVisible();
      // Celular: solo el paso actual, con su número; las etapas apiladas, sin la columna «Lo que nos diste».
      await expect(page.getByText(/^Paso 2 de 4 · El equipo trabaja$/)).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Lo que nos diste' })).toHaveCount(0);
      await expect(page.locator('article.rl-agent').first()).toBeVisible();
      await revisar(page, 'equipo', esquema);
    }
  });

  test('El equipo trabaja · con el texto al 200 % a 375 y 1024 px, nada se pisa ni desborda', async ({ page }) => {
    test.setTimeout(120_000);
    for (const vista of [CELULAR, { width: 1024, height: 768 }]) {
      await page.setViewportSize(vista);
      await abrir(page, `/caso/${await crearCaso(api)}`, 'light');
      // La etapa Investigar: chips «Trabajando…», los más anchos, junto a oficios largos.
      await expect(page.getByText('Consultando la Ley Federal de Protección al Consumidor')).toBeVisible({ timeout: 30_000 });
      expect(await solapesEnTarjetas(page), `antes de ampliar, a ${vista.width} px`).toEqual([]);
      await ampliarTextoAl200(page);
      expect(await solapesEnTarjetas(page), `texto al 200 %, a ${vista.width} px`).toEqual([]);
      await sinDesbordeHorizontal(page, `equipo con texto al 200 % a ${vista.width} px`);
    }
  });

  test('Enviado · dos columnas 7/5 con panel fijo; buzón de prueba, «Respondes desde el correo» y el enlace del caso', async ({ page }) => {
    await mantenerEnviado(page, enviado);
    for (const vista of [ESCRITORIO, CELULAR]) {
      await page.setViewportSize(vista);
      for (const esquema of ESQUEMAS) {
        await abrir(page, `/caso/${enviado}`, esquema);
        const titulo = page.getByRole('heading', { level: 1, name: 'Tu carta va en camino.' });
        await expect(titulo).toBeVisible();
        await expect(page.getByText('Enviado', { exact: true }).first()).toBeVisible();
        await expect(page.getByText(/Respondes desde el correo\./)).toBeVisible();
        await expect(page.getByText('Tu queja ante Profeco, ya escrita. La presentas tú.')).toBeVisible();
        await expect(page.getByText(/^el buzón de prueba$/i)).toBeVisible();
        expect(await page.locator('main').innerText()).not.toContain(BUZON_DEMO);
        expect(await page.locator('main').innerText()).not.toContain('buzon-de-prueba@example.invalid');
        await expect(page.getByText(/el correo se envía a un buzón de prueba, no a la tienda\./)).toBeVisible();
        await expect(page.getByText('No necesitas cuenta. Este enlace es tu caso: guárdalo.')).toBeVisible();
        await expect(page.getByText(new RegExp(`/caso/${enviado}$`))).toBeVisible();
        await expect(page.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
        // El contrato de hoy no trae plazos: el bloque no se muestra.
        await expect(page.getByRole('heading', { name: 'Tus plazos' })).toHaveCount(0);
        expect(await page.locator('main').innerText()).not.toMatch(/con un toque/i);

        const correo = page.getByRole('heading', { name: 'El correo que salió' });
        if (vista === ESCRITORIO) {
          const t = await caja(page, titulo);
          const c = await caja(page, correo);
          expect(c.x, 'el correo va en la columna derecha').toBeGreaterThan(t.x + 500);
          expect(Math.abs(c.y - t.y), 'las dos columnas empiezan arriba').toBeLessThan(80);
          expect(await esFijo(correo), 'el panel derecho es fijo').toBe(true);
        } else {
          const linea = page.getByRole('list', { name: 'Qué pasa ahora' });
          expect((await caja(page, correo)).y, 'celular: el correo va después de la línea de tiempo').toBeGreaterThan((await caja(page, linea)).y);
          expect(await esFijo(correo)).toBe(false);
        }
        await revisar(page, 'enviado', esquema);
      }
    }
  });

  // QA del 12-12, C3: con un comercio de nombre largo, el ícono de sonido bajaba a una segunda línea.
  test('Encabezado a 375 px · con un comercio de nombre largo, el ícono de sonido no se mueve', async ({ page }) => {
    await page.setViewportSize(CELULAR);
    for (const tienda of ['TIENDA CENTRO DEPARTAMENTAL', 'COMERCIALIZADORA INTERNACIONAL DE ELECTRODOMÉSTICOS DEL CENTRO SA DE CV']) {
      await page.unrouteAll({ behavior: 'wait' });
      await page.route(`**/api/casos/${enviado}?*`, async (route: Route) => {
        const real = await route.fetch();
        const cuerpo = await real.json();
        cuerpo.caso.estado = 'enviado';
        cuerpo.caso.seguimiento.programadoPara = new Date(Date.now() + 5 * 86_400_000).toISOString();
        cuerpo.caso.hechos.tienda = tienda;
        await route.fulfill({ response: real, json: cuerpo });
      });
      await abrir(page, `/caso/${enviado}`, 'light');
      const nombre = page.locator('main').getByText(`Reclamo a ${tienda}`);
      const sonido = page.getByRole('button', { name: 'Silenciar sonidos' });
      // Con el chip corto («Enviado») y con el largo («Te toca a ti»).
      for (const chip of ['Enviado', 'Te toca a ti']) {
        if (chip === 'Te toca a ti') await page.getByRole('button', { name: '¿Ya te respondieron?' }).click();
        await expect(page.locator('main .rl-chip').first()).toHaveText(chip);
        const n = await caja(page, nombre);
        const s = await caja(page, sonido);
        const donde = `«${tienda}» con el chip «${chip}»`;
        expect(s.x + s.width, `el ícono queda pegado a la derecha en ${donde}`).toBeGreaterThan(CELULAR.width - 16 - 2);
        expect(s.x, `el ícono va a la derecha del nombre en ${donde}`).toBeGreaterThanOrEqual(n.x + n.width - 1);
        expect(s.y, `el ícono no baja a otra línea en ${donde}`).toBeLessThan(n.y + n.height);
        expect(n.height, `el nombre ocupa dos líneas como máximo en ${donde}`).toBeLessThanOrEqual(2 * 22 * 1.25 + 2);
        await sinDesbordeHorizontal(page, donde);
        expect(await controlesChicos(page), `EV-24 en ${donde}`).toEqual([]);
      }
    }
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('Seguimiento · tarjeta de 560 px; botones lado a lado en escritorio y apilados en celular', async ({ page }) => {
    await mantenerEnviado(page, enviado);
    for (const vista of [ESCRITORIO, CELULAR]) {
      await page.setViewportSize(vista);
      for (const esquema of ESQUEMAS) {
        await abrir(page, `/caso/${enviado}`, esquema);
        await page.getByRole('button', { name: '¿Ya te respondieron?' }).click();
        const titulo = page.getByRole('heading', { level: 1, name: '¿Ya te respondió Coppel?' });
        await expect(titulo).toBeVisible();
        await expect(page.getByText('Te toca a ti', { exact: true }).first()).toBeVisible();
        const si = await caja(page, page.getByRole('button', { name: 'Sí, se resolvió' }));
        const no = await caja(page, page.getByRole('button', { name: 'No me han respondido' }));
        const tarjeta = await caja(page, page.locator('main .rl-card').filter({ has: titulo }));
        expect(tarjeta.width, 'tarjeta de 560 px como máximo').toBeLessThanOrEqual(560);
        if (vista === ESCRITORIO) {
          expect(Math.abs(si.y - no.y), 'escritorio: lado a lado').toBeLessThan(2);
          expect(tarjeta.x + tarjeta.width / 2, 'escritorio: centrada en el contenido').toBeCloseTo((BARRA_LATERAL + ESCRITORIO.width) / 2, -1);
        } else {
          expect(no.y, 'celular: uno debajo del otro').toBeGreaterThan(si.y + si.height - 1);
          expect(si.width, 'celular: a todo el ancho de la tarjeta').toBeGreaterThan(tarjeta.width - 60);
        }
        await revisar(page, 'seguimiento', esquema);
      }
    }
  });

  test('EV-25 · seguimiento y escalado solo con teclado', async ({ page }) => {
    await mantenerEnviado(page, escalado);
    await page.setViewportSize(CELULAR);
    await abrir(page, `/caso/${escalado}`, 'light');
    await expect(page.getByRole('heading', { level: 1, name: 'Tu carta va en camino.' })).toBeVisible();

    /** Avanza con Tab hasta el control con ese nombre (máximo 40 pasos) y lo activa con Enter. */
    const tabHasta = async (rol: 'button' | 'link', nombre: string) => {
      const objetivo = page.getByRole(rol, { name: nombre });
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        if (await objetivo.evaluate(el => el === document.activeElement).catch(() => false)) {
          await page.keyboard.press('Enter');
          return;
        }
      }
      throw new Error(`Con Tab no se llega a «${nombre}»`);
    };

    await tabHasta('button', '¿Ya te respondieron?');
    await expect(page.getByRole('heading', { level: 1, name: '¿Ya te respondió Coppel?' })).toBeVisible();
    await tabHasta('button', 'No me han respondido');
    // La respuesta pasa por el servidor: en una máquina cargada puede tardar más que la espera por defecto.
    await expect(page.getByRole('heading', { level: 1, name: 'Sigamos: tu queja ante Profeco está lista' })).toBeVisible({ timeout: 20_000 });
    await tabHasta('button', 'Copiar texto');
    await expect(page.getByText(/^Copiado ✓$|^No se pudo copiar/)).toBeVisible();
  });

  test('Escalado · queja ante Profeco: texto a la izquierda; documentos, pasos y portal a la derecha, fijos', async ({ page }) => {
    // Si la prueba de teclado no corrió (por ejemplo con --grep), se escala por la API.
    const r = await responder(api, escalado, 'sin_respuesta');
    expect([200, 409]).toContain(r.status());
    for (const vista of [ESCRITORIO, CELULAR]) {
      await page.setViewportSize(vista);
      for (const esquema of ESQUEMAS) {
        await abrir(page, `/caso/${escalado}`, esquema);
        const titulo = page.getByRole('heading', { level: 1, name: 'Sigamos: tu queja ante Profeco está lista' });
        await expect(titulo).toBeVisible();
        await expect(page.getByText(/La presentas tú desde tu cuenta de Concilianet/)).toBeVisible();
        const texto = page.getByRole('heading', { name: 'El texto de tu queja' });
        const pasos = page.getByRole('heading', { name: 'Pasos' });
        await expect(page.getByRole('heading', { name: 'Qué adjuntar' })).toBeVisible();
        const portal = page.getByRole('link', { name: /Ir a Concilianet/ });
        await expect(portal).toHaveAttribute('target', '_blank');
        // Nunca decimos que la presentamos nosotros.
        expect(await page.locator('main').innerText()).not.toMatch(/presentamos/i);
        if (vista === ESCRITORIO) {
          expect((await caja(page, pasos)).x, 'pasos a la derecha del texto').toBeGreaterThan((await caja(page, texto)).x + 500);
          expect(await esFijo(pasos)).toBe(true);
        } else {
          expect((await caja(page, pasos)).y, 'celular: pasos después del texto').toBeGreaterThan((await caja(page, texto)).y);
        }
        await revisar(page, 'escalado', esquema);
      }
    }
  });

  test('Error · tarjeta centrada de 560 px con el motivo, la salida y lo alcanzado', async ({ page }) => {
    // El equipo de prueba no falla: se simula la lectura de un caso que terminó en error, con su corrida real.
    await page.route(`**/api/casos/${enviado}?*`, async (route: Route) => {
      const real = await route.fetch();
      const cuerpo = await real.json();
      cuerpo.caso.estado = 'error';
      cuerpo.caso.error = { codigo: 'FALTA_FECHA', mensaje: MOTIVO_ERROR, agente: 'lector' };
      await route.fulfill({ response: real, json: cuerpo });
    });
    for (const vista of [ESCRITORIO, CELULAR]) {
      await page.setViewportSize(vista);
      for (const esquema of ESQUEMAS) {
        await abrir(page, `/caso/${enviado}`, esquema);
        const titulo = page.getByRole('heading', { level: 1, name: 'No pudimos terminar tu reclamo' });
        await expect(titulo).toBeVisible();
        await expect(page.getByRole('main').getByRole('alert')).toHaveText(MOTIVO_ERROR);
        await expect(page.getByText('Con un problema', { exact: true }).first()).toBeVisible();
        await expect(page.getByRole('link', { name: 'Subir otra foto' })).toHaveAttribute('href', '/');
        await expect(page.getByRole('heading', { name: 'Lo que alcanzamos a hacer' })).toBeVisible();
        const tarjeta = await caja(page, page.locator('main .rl-card').filter({ has: titulo }));
        expect(tarjeta.width).toBeLessThanOrEqual(560);
        await revisar(page, 'error', esquema);
      }
    }
  });
});
