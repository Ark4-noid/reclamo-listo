// Cobros indebidos (C9) de punta a punta con COBROS=1: entrada única real → detección → carta → aprobar → enviado.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { carpetaCapturas } from '../apoyo/capturas';

const FOTO = readFileSync('demo/mx/estado-cuenta-banco-demo.png');
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

const ZONAS = ['America/Mexico_City', 'America/Santiago'] as const;
/** Fecha de corte impresa en la imagen de demo y su plazo de aclaración: 90 días naturales desde el corte (R14). */
const CORTE = '2026-11-30';
const LIMITE = '2027-02-28';

async function crearCobro(request: APIRequestContext, relato: string, zonaHoraria: string = ZONAS[0]): Promise<string> {
  const entrada = await request.post('/api/entradas', {
    multipart: {
      foto: { name: 'estado-cuenta-banco-demo.png', mimeType: 'image/png', buffer: FOTO },
      zonaHoraria,
    },
  });
  expect(entrada.status(), await entrada.text()).toBe(201);
  const { id, clasificacion } = await entrada.json();
  // La imagen trae Ciudad de México y MXN: México por documento, también con el navegador en Santiago.
  expect(clasificacion).toMatchObject({ tipo: 'estado_cuenta', pais: 'MX', paisOrigen: 'documento' });
  // Sin confirmar el país: nadie preguntó «¿Dónde fue?».
  const inicio = await request.post(`/api/entradas/${id}/iniciar`, { multipart: { relato } });
  expect(inicio.ok(), await inicio.text()).toBe(true);
  const destino = await inicio.json();
  expect(destino.tipo).toBe('cobro');
  return destino.id;
}

async function sinInfraccionesSerias(page: Page) {
  // Se mide el estado final: un fundido de entrada o la transición de color al cambiar de tema dejan, por unos
  // cuadros, un contraste menor que el real. Solo se esperan las animaciones cortas: ni el parpadeo de los
  // personajes (no termina nunca) ni una cuenta regresiva (dura segundos y la pantalla cambia al terminar).
  await page.waitForFunction(() => document.getAnimations().every(a => {
    const fin = Number(a.effect?.getComputedTiming().endTime ?? 0);
    return a.playState !== 'running' || !Number.isFinite(fin) || fin > 1500;
  }));
  const r = await new AxeBuilder({ page }).analyze();
  const serias = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(serias.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** «Revísalo tú»: nada viene marcado; la persona marca un cobro y confirma. */
async function elegir(page: Page, fila: RegExp) {
  await expect(page.getByRole('heading', { name: '¿Cuál de estos cobros quieres reclamar?' })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await page.getByRole('checkbox', { name: fila }).check();
  await page.getByRole('button', { name: 'Reclamar estos cobros' }).click();
}

async function leerCaso(request: APIRequestContext, id: string) {
  const r = await request.get(`/api/casos/${id}`);
  expect(r.ok()).toBe(true);
  return (await r.json()).caso;
}

for (const zona of ZONAS) test.describe(zona, () => {
  test.use({ timezoneId: zona });
  test(`recorrido mínimo en ${zona}: cobro repetido → carta al comercio → aprobar → enviado`, async ({ page, request }, info) => {
    const id = await crearCobro(request, 'Me cobraron dos veces en Tienda Centro, quiero que me devuelvan uno.', zona);
    await page.goto(`/caso/${id}`);
    // El relato nunca selecciona: la persona marca a mano el cobro repetido (nada viene marcado).
    await elegir(page, /^Movimiento 4: Tienda Centro/);
    await expect(page.getByRole('heading', { level: 1, name: 'Encontramos el cobro repetido' })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText('Dos cobros de $1,299.00 de Tienda Centro')).toBeVisible();
    // La fila reclamada se distingue con palabra e ícono, no solo con color.
    await expect(page.getByText('Repetido', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Va al comercio' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tu plazo con el banco' })).toBeVisible();
    // La imagen trae año y fecha de corte: el plazo sale confirmado, nunca como estimación.
    await expect(page.getByText('(90 días naturales desde la fecha de corte).')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/estimaci[oó]n/i);
    await expect(page.locator('main')).not.toContainText('¿Dónde fue?');
    await expect(page.getByText('No guardamos tu número de cuenta ni tu saldo')).toBeVisible();
    await expect(page.getByText(/buzón de prueba/).first()).toBeVisible();
    await sinInfraccionesSerias(page);
    const capturar = zona === ZONAS[0];
    if (capturar) await page.screenshot({ path: `${carpetaCapturas('v2-c9')}/cobro-${info.project.name === 'celular' ? 375 : 1280}-claro.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await sinInfraccionesSerias(page);
    if (capturar) await page.screenshot({ path: `${carpetaCapturas('v2-c9')}/cobro-${info.project.name === 'celular' ? 375 : 1280}-oscuro.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'light' });

    // Áreas táctiles de al menos 44 px en el botón principal y el cambio de vía.
    for (const control of [page.getByRole('button', { name: 'Aprobar y enviar' }), page.getByRole('button', { name: 'No hice esa compra' })]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    await page.getByLabel('Tu correo').fill(PERSONA.correo);
    await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
    await expect.poll(async () => (await leerCaso(request, id)).estado, { timeout: 30_000 }).toBe('enviado');
    // El mismo título de enviado que ticket y vuelo.
    await expect(page.getByRole('heading', { level: 1, name: 'Tu carta va en camino.' })).toBeVisible({ timeout: 15_000 });

    const caso = await leerCaso(request, id);
    expect(caso.cobro).toMatchObject({ via: 'comercio', montoReclamado: 1299, senalados: [4], fechaCorte: CORTE, limite: LIMITE });
    expect(caso.cobro.anioSupuesto).toBeUndefined();
    expect(caso.pais).toBe('MX');
    expect(caso.envio.para).toBe('buzon-de-prueba@example.invalid');
    // EV-90: ningún dato del caso lleva 8 dígitos seguidos. Se excluyen solo identificadores técnicos aleatorios
    // (id, corrida, claves de envío y la huella del PDF), que pueden traer dígitos por azar.
    const TECNICOS = new Set(['id', 'runId', 'pdfSha256', 'clave', 'idProveedor']);
    expect(JSON.stringify(caso, (k, v) => (TECNICOS.has(k) ? undefined : v))).not.toMatch(/\d{8,}/);
  });
});

test('revísalo tú: sin señal clara, la persona elige el cobro y la vía del banco', async ({ page, request }) => {
  const id = await crearCobro(request, 'Hay algo raro en mi estado de cuenta de este mes.');
  await page.goto(`/caso/${id}`);
  await expect(page.getByRole('heading', { name: '¿Cuál de estos cobros quieres reclamar?' })).toBeVisible({ timeout: 90_000 });
  // Nada viene marcado: no se reclama sin selección explícita.
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reclamar estos cobros' })).toBeDisabled();
  // QA del 12-12, B3: elegir el cobro es un paso normal. El encabezado dice «Te toca a ti», no «Con un problema».
  await expect(page.locator('main [data-estado="te-toca"]').first()).toHaveText('Te toca a ti');
  await expect(page.locator('main [data-estado="problema"]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Con un problema');
  await sinInfraccionesSerias(page);
  await page.getByRole('checkbox', { name: /Cine Demo/ }).check();
  await page.getByRole('button', { name: 'Reclamar estos cobros' }).click();

  await expect(page.getByRole('group', { name: '¿Le compraste algo a Cine Demo?' })).toBeVisible();
  await sinInfraccionesSerias(page);
  await page.getByRole('button', { name: /No hice esa compra/ }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Tu solicitud de aclaración está lista' })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole('heading', { name: 'Va a tu banco' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Esto lo presentas tú en tu banco' })).toBeVisible();
  await expect(page.getByText(/la ley prevé que no te exija ese pago/)).toBeVisible();
  await expect(page.getByText(/buzón de prueba, no a tu banco/)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/profeco/i);
  await sinInfraccionesSerias(page);

  const caso = await leerCaso(request, id);
  expect(caso.cobro).toMatchObject({ via: 'banco', viaOrigen: 'persona', senalados: [5], montoReclamado: 149 });
  expect(caso.escalamiento.organismo).toBe('CONDUSEF');
  // EV-125: con fecha de corte, el plazo cuenta desde el corte.
  expect(caso.cobro.limite).toBe(new Date(Date.parse(`${caso.cobro.fechaCorte}T00:00:00Z`) + 90 * 86_400_000).toISOString().slice(0, 10));
  expect(caso.cobro).toMatchObject({ fechaCorte: CORTE, limite: LIMITE });
  expect(JSON.stringify(caso)).not.toMatch(/profeco/i);
});

// QA del 12-12, B1: con el teclado, Enter en «Tu nombre» pasa a «Tu correo» (antes el correo quedaba pegado al nombre).
test('teclado: Enter en «Tu nombre» pasa a «Tu correo» y Enter en «Tu correo» aprueba', async ({ page, request }) => {
  const id = await crearCobro(request, 'Me cobraron dos veces en Tienda Centro, quiero que me devuelvan uno.');
  await page.goto(`/caso/${id}`);
  await elegir(page, /^Movimiento 4: Tienda Centro/);
  await expect(page.getByRole('heading', { level: 1, name: 'Encontramos el cobro repetido' })).toBeVisible({ timeout: 90_000 });
  const nombre = page.getByLabel('Tu nombre');
  const correo = page.getByLabel('Tu correo');
  await expect(nombre).toHaveAttribute('enterkeyhint', 'next');
  await expect(correo).toHaveAttribute('enterkeyhint', 'send');
  await nombre.click();
  await page.keyboard.type(PERSONA.nombre);
  await page.keyboard.press('Enter');
  await expect(correo).toBeFocused();
  await page.keyboard.type(PERSONA.correo);
  await expect(nombre).toHaveValue(PERSONA.nombre);
  await expect(correo).toHaveValue(PERSONA.correo);
  // La firma de la carta lleva solo el nombre.
  await expect(page.locator('main')).not.toContainText(`${PERSONA.nombre}${PERSONA.correo}`);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await leerCaso(request, id)).estado, { timeout: 30_000 }).toBe('enviado');
  expect((await leerCaso(request, id)).persona).toEqual(PERSONA);
});

// Revisión #80, hallazgo 5: después de aprobar la vía del banco, la confirmación dice la verdad.
test('vía del banco: la confirmación pide presentarla y no promete respuesta de la tienda', async ({ page, request }) => {
  const id = await crearCobro(request, 'No hice esa compra de Cine Demo.');
  await page.goto(`/caso/${id}`);
  await elegir(page, /Cine Demo/);
  await expect(page.getByRole('heading', { level: 1, name: 'Tu solicitud de aclaración está lista' })).toBeVisible({ timeout: 90_000 });
  await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
  await page.getByLabel('Tu correo').fill(PERSONA.correo);
  await page.getByRole('button', { name: 'Aprobar y guardar mi solicitud' }).click();
  await expect.poll(async () => (await leerCaso(request, id)).estado, { timeout: 30_000 }).toBe('enviado');
  await expect(page.getByRole('heading', { level: 1, name: 'Listo. Tu solicitud de aclaración está guardada.' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Ahora preséntala tú en tu banco. Nosotros no la presentamos.')).toBeVisible();
  const main = page.locator('main');
  await expect(main).not.toContainText('La tienda te responderá');
  await expect(main).not.toContainText('ticket.jpg');
  await expect(main).not.toContainText(/profeco/i);
  await expect(main).toContainText('reclamo.pdf (sin tu captura)');
  await sinInfraccionesSerias(page);
});

// Revisión #80, hallazgo 4: si falla guardar las respuestas, quedan y se puede reintentar.
test('si falla guardar las respuestas, se conservan y se puede reintentar', async ({ page, request }) => {
  const id = await crearCobro(request, 'Hay algo raro en mi estado de cuenta de este mes.');
  await page.goto(`/caso/${id}`);
  await expect(page.getByRole('heading', { name: '¿Cuál de estos cobros quieres reclamar?' })).toBeVisible({ timeout: 90_000 });
  let fallar = true;
  await page.route('**/datos', route => (fallar
    ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { codigo: 'ERROR_INTERNO', mensaje: 'Falla temporal' } }) })
    : route.continue()));
  await page.getByRole('checkbox', { name: /Cine Demo/ }).check();
  await page.getByRole('button', { name: 'Reclamar estos cobros' }).click();
  await page.getByRole('button', { name: /No hice esa compra/ }).click();
  const reintentar = page.getByRole('button', { name: 'Enviar mis respuestas de nuevo' });
  await expect(reintentar).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cambiar mis respuestas' })).toBeVisible();
  await sinInfraccionesSerias(page);
  fallar = false;
  await reintentar.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tu solicitud de aclaración está lista' })).toBeVisible({ timeout: 90_000 });
  expect((await leerCaso(request, id)).cobro).toMatchObject({ via: 'banco', senalados: [5] });
});

// Revisión #80, hallazgo 3: un reclamo junta cargos de un solo comercio.
test('revísalo tú no deja mezclar comercios en un reclamo', async ({ page, request }) => {
  const id = await crearCobro(request, 'Hay algo raro en mi estado de cuenta de este mes.');
  await page.goto(`/caso/${id}`);
  await expect(page.getByRole('heading', { name: '¿Cuál de estos cobros quieres reclamar?' })).toBeVisible({ timeout: 90_000 });
  await page.getByRole('checkbox', { name: /Super del Valle/ }).check();
  await page.getByRole('checkbox', { name: /Cine Demo/ }).click();
  await expect(page.getByRole('checkbox', { name: /Cine Demo/ })).not.toBeChecked();
  await expect(page.getByRole('alert').filter({ hasText: 'Un reclamo es para un solo comercio' })).toBeVisible();
});
