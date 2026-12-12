// Corte C3 · pantalla de aprobación (docs/spec/v2/01-flujo.md §3, 02-ui-responsiva.md §3 y EV-20/21/24,
// 10-cambios-de-revision.md R5 · EV-113 y R19). Casos sin persona y país sin certeza: los da un doble
// sobre la lectura del caso (`page.route`), porque hoy solo `POST /api/casos` crea casos y siempre con persona.
import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Request } from '@playwright/test';
import type { Caso, Clasificacion } from '@/contracts';
import { PERSONA, casoListo } from './apoyo/caso';
import { CLAVE_PRUEBA_EDICION } from '@/components/aprobacion/edicionCarta';
import { carpetaCapturas } from '../apoyo/capturas';

const CLAVE_PERSONA = 'reclamo-listo:persona';
const TITULO = 'Tu carta está lista.';
const ENVIADO = 'Tu carta va en camino.';
const CAPTURAS = carpetaCapturas('v2-c3');

type Esquema = 'light' | 'dark';
const NOMBRE_ESQUEMA: Record<Esquema, string> = { light: 'claro', dark: 'oscuro' };

const botonAprobar = (page: Page) => page.getByRole('button', { name: 'Aprobar y enviar' });

/** La lectura del caso llega con estos cambios (por defecto, sin persona: un caso de la entrada única). */
async function doblarLectura(
  page: Page,
  id: string,
  cambios: Partial<Caso> | (() => Partial<Caso>) = { persona: null },
): Promise<void> {
  await page.route(u => u.pathname === `/api/casos/${id}`, async route => {
    if (route.request().method() !== 'GET') return route.fallback();
    const respuesta = await route.fetch();
    const cuerpo = (await respuesta.json()) as { caso: Caso };
    const extra = typeof cambios === 'function' ? cambios() : cambios;
    await route.fulfill({ response: respuesta, json: { ...cuerpo, caso: { ...cuerpo.caso, ...extra } } });
  });
}

function registrarAprobar(page: Page): Request[] {
  const vistas: Request[] = [];
  page.on('request', r => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/aprobar')) vistas.push(r);
  });
  return vistas;
}

/** «Editar la carta» está apagada por defecto (PUT /carta aún no está en main): las pruebas de edición la encienden. */
async function encenderEdicion(page: Page): Promise<void> {
  await page.addInitScript(clave => localStorage.setItem(clave, '1'), CLAVE_PRUEBA_EDICION);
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
      // Tolerancia de 0,01 px: lejos del inicio de la página (y > 2048), getBoundingClientRect pierde precisión
      // (float32) y un control de 44 px exactos puede medir 43,9998.
      .filter(({ r }) => r.width < 43.99 || r.height < 43.99)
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
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 30_000 });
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
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 30_000 });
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
    // Revisión #68 (6): el error se asocia a los campos y el foco va al primero.
    await expect(page.getByLabel('Tu nombre')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Tu correo')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Tu nombre')).toBeFocused();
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
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 30_000 });
    expect(aprobaciones[0]?.postDataJSON()).toEqual({ cartaVersion: 1 });
  });

  test('país sin certeza: «Cambiar a Chile» va a la ruta real de datos y la pantalla refleja su respuesta', async ({ page }) => {
    const { id } = await casoListo(page.request);
    const clasificacion: Clasificacion = {
      tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'zona_horaria', senales: [], resumen: 'Ticket de Coppel',
    };
    await doblarLectura(page, id, { clasificacion });
    await abrirAprobacion(page, id);

    await expect(page.getByText('Preparamos tu reclamo con la ley de México. ¿Compraste en Chile?')).toBeVisible();
    const respuesta = page.waitForResponse(
      r => r.request().method() === 'POST' && new URL(r.url()).pathname === `/api/casos/${id}/datos`,
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    const r = await respuesta;
    expect(r.request().postDataJSON()).toEqual({ respuestas: { pais: 'CL' }, versionEsperada: 0 });
    // Ruta real de C2a. Responde 404 si ENTRADA_UNICA está apagada (así corre este e2e), 409 CAMINO_NO_DISPONIBLE
    // si Chile no está en PAISES_HABILITADOS y 200 si lo acepta. En cada caso la pantalla lo refleja sin romperse.
    expect([200, 404, 409]).toContain(r.status());
    if (r.status() === 200) {
      await expect(page.getByRole('button', { name: /Cambiar a Chile|Cambiando/ })).toHaveCount(0);
    } else {
      const { error } = (await r.json()) as { error: { mensaje: string } };
      await expect(page.getByRole('alert').filter({ hasText: error.mensaje })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cambiar a Chile' })).toBeEnabled();
    }
    await expect(page.getByRole('heading', { name: TITULO })).toBeVisible();
  });

  test('país sin certeza: con el país aceptado, el caso que vuelve se muestra', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    const clasificacion: Clasificacion = {
      tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'zona_horaria', senales: [], resumen: 'Ticket de Coppel',
    };
    await doblarLectura(page, id, { clasificacion });
    const pedidos: unknown[] = [];
    // Doble de un servidor con Chile habilitado (en las pruebas, PAISES_HABILITADOS es solo MX).
    await page.route(u => u.pathname === `/api/casos/${id}/datos`, async route => {
      pedidos.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, json: { caso: { ...caso, clasificacion: { ...clasificacion, paisOrigen: 'documento' }, versionDatos: 1 } } });
    });
    await abrirAprobacion(page, id);
    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    await expect(page.getByRole('button', { name: 'Cambiar a Chile' })).toHaveCount(0);
    expect(pedidos).toEqual([{ respuestas: { pais: 'CL' }, versionEsperada: 0 }]);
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
    await encenderEdicion(page);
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
    await encenderEdicion(page);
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

  test('revisión #68 (1) · con el editor abierto, Enter en «Tu correo» no aprueba', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    const aprobaciones = registrarAprobar(page);
    await encenderEdicion(page);
    await abrirAprobacion(page, id);
    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    await page.getByLabel('Tu correo').fill(PERSONA.correo);
    await page.getByRole('button', { name: 'Editar la carta' }).click();
    await page.getByLabel('Lo que pasó').fill('Un cambio que todavía no se guarda.');

    await page.getByLabel('Tu correo').press('Enter');
    await expect(botonAprobar(page)).toBeDisabled();
    await expect(page.getByText('Guarda o cancela tus cambios para enviar.')).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(aprobaciones, 'no se aprueba con cambios sin guardar').toHaveLength(0);

    // Al cancelar, la carta vuelve a ser la que se ve y Enter aprueba esa.
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await page.getByLabel('Tu correo').press('Enter');
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 30_000 });
    expect(aprobaciones).toHaveLength(1);
    expect(aprobaciones[0]?.postDataJSON()).toEqual({ cartaVersion: 1, persona: PERSONA });
  });

  test('revisión #68 (2) · 409 al cambiar el país: se relee el caso, se conserva lo escrito y se reintenta con la versión nueva', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    const clasificacion: Clasificacion = {
      tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'zona_horaria', senales: [], resumen: 'Ticket de Coppel',
    };
    let versionServidor = 0;
    await doblarLectura(page, id, () => ({ persona: null, clasificacion, versionDatos: versionServidor }));
    const versiones: number[] = [];
    await page.route(u => u.pathname === `/api/casos/${id}/datos`, async route => {
      const { versionEsperada } = route.request().postDataJSON() as { versionEsperada: number };
      versiones.push(versionEsperada);
      if (versionEsperada !== versionServidor) {
        await route.fulfill({ status: 409, json: { error: { codigo: 'VERSION_DESACTUALIZADA', mensaje: 'Tus datos cambiaron.' } } });
      } else {
        await route.fulfill({ status: 200, json: { caso: { ...caso, persona: null, clasificacion: { ...clasificacion, paisOrigen: 'documento' }, versionDatos: versionServidor + 1 } } });
      }
    });
    await abrirAprobacion(page, id);
    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    versionServidor = 1; // otro cambio llegó al servidor mientras la persona miraba

    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Tu caso cambió mientras lo revisabas' })).toBeVisible();
    await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);
    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    await expect.poll(() => versiones).toEqual([0, 1]);
    await expect(page.getByRole('button', { name: 'Cambiar a Chile' })).toHaveCount(0);
    await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);
  });

  test('revisión #68 (3) · si falla la recarga tras «La carta cambió», el borrador se conserva', async ({ page }) => {
    const { id, caso } = await casoListo(page.request);
    let cortarLectura = false;
    await page.route(u => u.pathname === `/api/casos/${id}`, route =>
      cortarLectura && route.request().method() === 'GET' ? route.abort('failed') : route.fallback());
    await page.route(u => u.pathname === `/api/casos/${id}/carta`, route => route.fulfill({
      status: 409,
      json: { error: { codigo: 'ESTADO_INVALIDO', mensaje: 'Este reclamo todavía no está listo para ese paso.' } },
    }));
    await encenderEdicion(page);
    await abrirAprobacion(page, id);
    const escrito = 'Lo que la persona escribió y no quiere perder.';
    await page.getByRole('button', { name: 'Editar la carta' }).click();
    await page.getByLabel('Lo que pasó').fill(escrito);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'La carta cambió. Recárgala.' })).toBeVisible();

    cortarLectura = true;
    await page.getByRole('button', { name: 'Recargar la carta' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'No pudimos conectarnos' })).toBeVisible();
    await expect(page.getByLabel('Lo que pasó')).toHaveValue(escrito);

    cortarLectura = false;
    await page.getByRole('button', { name: 'Recargar la carta' }).click();
    await expect(page.getByLabel('Lo que pasó')).toHaveCount(0);
    await expect(page.locator('article[data-theme="light"]')).toContainText(caso.carta!.parrafoFalla);
  });

  test('revisión #68 (4) · con el texto al 200 %, la barra fija no tapa el control enfocado', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    await abrirAprobacion(page, id);
    // Duplica tamaño de letra e interlineado calculados de cada elemento (como un zoom de texto al 200 %).
    await page.evaluate(() => {
      const medidas = Array.from(document.querySelectorAll<HTMLElement>('body *')).map(el => {
        const cs = getComputedStyle(el);
        return { el, letra: parseFloat(cs.fontSize), linea: cs.lineHeight === 'normal' ? null : parseFloat(cs.lineHeight) };
      });
      for (const { el, letra, linea } of medidas) {
        el.style.fontSize = `${letra * 2}px`;
        if (linea !== null) el.style.lineHeight = `${linea * 2}px`;
      }
    });
    await page.getByRole('link', { name: 'Ver PDF' }).focus();
    const tapados: string[] = [];
    const vistos: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(150);
      // Recorre los controles de la pantalla; el botón deshabilitado no toma foco, así que se para al salir de main.
      const r = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        const main = document.querySelector('main');
        const b = document.querySelector('main div.sticky.bottom-0')?.getBoundingClientRect();
        if (!el || !main?.contains(el) || !b) return null;
        if (document.querySelector('main div.sticky.bottom-0')?.contains(el)) return null;
        const e = el.getBoundingClientRect();
        return { nombre: el.textContent?.trim().slice(0, 40) || el.id, tapado: e.bottom > b.top + 1 && e.top < b.bottom, abajo: e.bottom, tope: b.top };
      });
      if (r === null) break;
      vistos.push(r.nombre);
      if (r.tapado) tapados.push(`${r.nombre}: ${Math.round(r.abajo)} > ${Math.round(r.tope)}`);
    }
    expect(vistos.length, 'recorrió los plegables y los campos').toBeGreaterThanOrEqual(5);
    expect(tapados, 'WCAG 2.4.11: el foco no queda debajo de la barra').toEqual([]);
  });

  test('revisión #68 (5) · «Olvidar mis datos» borra solo el nombre y el correo recordados', async ({ page }) => {
    const { id } = await casoListo(page.request);
    await doblarLectura(page, id);
    await page.addInitScript(([clave, persona]) => {
      if (!sessionStorage.getItem('sembrado')) {
        localStorage.setItem(clave, persona);
        sessionStorage.setItem('sembrado', '1');
      }
    }, [CLAVE_PERSONA, JSON.stringify(PERSONA)] as const);
    await abrirAprobacion(page, id);
    await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);

    await page.getByRole('button', { name: 'Olvidar mis datos en este navegador' }).click();
    await expect(page.getByLabel('Tu nombre')).toHaveValue('');
    await expect(page.getByLabel('Tu correo')).toHaveValue('');
    await expect(page.getByLabel('Tu nombre')).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'Borramos tu nombre y tu correo de este navegador.' })).toBeVisible();
    await expect(page.locator('[data-firma]')).toHaveText('[Tu nombre]');
    expect(await page.evaluate(clave => localStorage.getItem(clave), CLAVE_PERSONA)).toBeNull();
    await expect(page.getByRole('button', { name: 'Olvidar mis datos en este navegador' })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { name: TITULO })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('Tu nombre')).toHaveValue('');
  });

  test('por defecto (producción): sin «Editar la carta» y, en un caso actual, sin selector de país ni POST /datos', async ({ page }) => {
    const { id } = await casoListo(page.request);
    const datos: string[] = [];
    page.on('request', r => {
      if (r.method() === 'POST' && new URL(r.url()).pathname === `/api/casos/${id}/datos`) datos.push(r.url());
    });
    await abrirAprobacion(page, id);
    await expect(page.getByRole('link', { name: 'Ver PDF' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar la carta' })).toHaveCount(0);
    await expect(page.getByLabel('Lo que pasó')).toHaveCount(0);
    // Caso del formulario actual (sin clasificación, ENTRADA_UNICA apagada): no se ofrece cambiar el país.
    await expect(page.getByRole('button', { name: /Cambiar a (Chile|México)/ })).toHaveCount(0);
    await expect(page.getByText(/¿Compraste en/)).toHaveCount(0);
    await botonAprobar(page).click();
    await expect(page.getByRole('heading', { name: ENVIADO })).toBeVisible({ timeout: 30_000 });
    expect(datos, 'nunca llama a POST /datos').toEqual([]);
  });

  test('recotejo #68 (R17) · 409 del país → el caso pasa por procesando → vuelve a aprobar: nombre y correo escritos siguen ahí', async ({ page }) => {
    const { id } = await casoListo(page.request);
    const clasificacion: Clasificacion = {
      tipo: 'boleta', confianza: 0.9, pais: 'MX', paisOrigen: 'zona_horaria', senales: [], resumen: 'Ticket de Coppel',
    };
    // Tras el 409, las siguientes lecturas devuelven el caso en procesando (otro cambio lanzó una corrida) y luego listo.
    let lecturasProcesando = 0;
    await doblarLectura(page, id, () => {
      if (lecturasProcesando > 0) {
        lecturasProcesando -= 1;
        return { persona: null, clasificacion, versionDatos: 1, estado: 'procesando' };
      }
      return { persona: null, clasificacion, versionDatos: 1 };
    });
    await page.route(u => u.pathname === `/api/casos/${id}/datos`, async route => {
      lecturasProcesando = 3;
      await route.fulfill({ status: 409, json: { error: { codigo: 'VERSION_DESACTUALIZADA', mensaje: 'Tus datos cambiaron.' } } });
    });
    await abrirAprobacion(page, id);
    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    await page.getByLabel('Tu correo').fill(PERSONA.correo);

    await page.getByRole('button', { name: 'Cambiar a Chile' }).click();
    // La aprobación se desmonta mientras el caso está en procesando…
    await expect(page.getByLabel('Tu nombre')).toHaveCount(0, { timeout: 15_000 });
    // …y al volver a listo_para_aprobar, lo escrito sigue ahí, sin haberse guardado en el navegador.
    await expect(page.getByRole('heading', { name: TITULO })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);
    await expect(page.getByLabel('Tu correo')).toHaveValue(PERSONA.correo);
    expect(await page.evaluate(clave => localStorage.getItem(clave), CLAVE_PERSONA)).toBeNull();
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
