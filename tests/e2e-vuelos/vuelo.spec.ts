// Vuelos México de punta a punta, con VUELOS=1 (07, R12, R17). EV-73, EV-78, EV-82, EV-124 y EV-127 en su parte
// de interfaz: foto o relato → cuatro respuestas → una sola corrida → compensación con fórmula → aprobar → enviado.
import { expect, test, type Page } from '@playwright/test';
import { capturar, controlesChicos, sinDesbordeHorizontal, sinInfraccionesSerias } from '../e2e-entrada/apoyo';
import { PERSONA, iniciarVuelo, responderCuatro } from './apoyo';
import { carpetaCapturas } from '../apoyo/capturas';

async function leerCaso(page: Page, id: string) {
  const r = await page.request.get(`/api/casos/${id}`);
  expect(r.status()).toBe(200);
  return (await r.json()) as { caso: { estado: string; corridas: number; enviosDatos: number; carta: { version: number } | null; vuelo: { precioOrigen: string } | null } };
}

/** Aprueba solo por la pantalla (C3, R5): nombre y correo en «Tus datos» y «Aprobar y enviar». Nada por la API. */
async function aprobar(page: Page): Promise<void> {
  const aprobaciones: string[] = [];
  page.on('request', r => { if (r.method() === 'POST' && /\/aprobar$/.test(r.url())) aprobaciones.push(r.url()); });
  await page.getByRole('textbox', { name: /Tu nombre/ }).fill(PERSONA.nombre);
  await page.getByRole('textbox', { name: /Tu correo/ }).fill(PERSONA.correo);
  await page.getByRole('button', { name: 'Aprobar y enviar' }).first().click();
  await expect.poll(() => aprobaciones.length).toBe(1);
}

test.describe('Vuelo retrasado · celular', () => {
  test('conserva dos respuestas al recargar y permite revisarlas con Atrás', async ({ page }) => {
    const id = await iniciarVuelo(page);
    await expect(page.getByRole('heading', { name: '¿Cuánto pagaste por el boleto?' })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('textbox', { name: /Precio del boleto/ }).fill('1,749.00');
    await page.getByRole('button', { name: 'Seguir', exact: true }).click();
    await page.getByRole('button', { name: /Más de 4 horas/ }).click();
    await expect(page.getByText('Pregunta 3 de 4')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: '¿Qué causa te dio la aerolínea?' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Pregunta 3 de 4')).toBeVisible();
    await page.getByRole('button', { name: 'Atrás', exact: true }).click();
    await expect(page.getByRole('button', { name: /Más de 4 horas/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Atrás', exact: true }).click();
    await expect(page.getByRole('textbox', { name: /Precio del boleto/ })).toHaveValue('1749');
    await page.getByRole('button', { name: 'Seguir', exact: true }).click();
    await page.getByRole('button', { name: /Más de 4 horas/ }).click();
    await page.getByRole('button', { name: /Falla técnica/ }).click();
    await page.getByRole('button', { name: /Mi dinero de vuelta/ }).click();
    await expect(page.locator('[data-compensacion="con-cifra"]').first()).toBeVisible({ timeout: 120_000 });
    await expect.poll(async () => (await leerCaso(page, id)).caso.enviosDatos).toBe(1);
    expect(await page.evaluate(caseId => Object.keys(localStorage).filter(key => key.startsWith(`rl:vuelo:preguntas:${caseId}:`)), id)).toEqual([]);
  });

  test('EV-127 · EV-73 · EV-82: cuatro respuestas, una corrida, cifra con fórmula, aprobar y enviado', async ({ page }) => {
    const id = await iniciarVuelo(page);

    // R17: el equipo no trabaja hasta tener los cuatro datos.
    await expect(page.getByRole('heading', { level: 1, name: '¿Cuánto pagaste por el boleto?' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Pregunta 1 de 4')).toBeVisible();
    expect((await leerCaso(page, id)).caso.corridas).toBe(0);
    await sinInfraccionesSerias(page, 'pregunta de precio');
    expect(await controlesChicos(page)).toEqual([]);
    await sinDesbordeHorizontal(page);
    await responderCuatro(page);

    // Compensación: «podrías tener derecho a al menos», la cifra, la fórmula y la ley con su fuente.
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta).toContainText('Podrías tener derecho a al menos');
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$437.25');
    await expect(tarjeta.locator('[data-formula]')).toHaveText('25 % × $1,749.00 = $437.25');
    await expect(tarjeta).toContainText('además del reintegro de tu boleto ($1,749.00)');
    await expect(tarjeta.getByRole('link', { name: /Ver la ley/ })).toHaveAttribute('href', /ordenjuridico\.gob\.mx/);
    await expect(page.locator('[data-condicion]').first()).toContainText('Aplica si la causa es de la aerolínea');
    await expect(page.getByText('no inferior a $437.25').first()).toBeVisible();
    await expect(page.getByText('Aero Demo es una aerolínea de demostración. No existe.').first()).toBeVisible();

    const { caso } = await leerCaso(page, id);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, enviosDatos: 1, vuelo: { precioOrigen: 'persona' } });
    await sinInfraccionesSerias(page, 'aprobación del vuelo');
    await sinDesbordeHorizontal(page);
    await capturar(page, { path: `${carpetaCapturas('v2-c8')}/aprobacion-375-claro.png`, fullPage: true });

    // Un solo «Lo que entendimos» (el del vuelo) y el pase de abordar, no «tu ticket».
    await expect(page.getByText('Lo que entendimos', { exact: true })).toHaveCount(1);
    await expect(page.locator('[data-datos-vuelo]')).toHaveCount(1);
    await expect(page.getByText(/tu ticket/)).toHaveCount(0);
    await expect(page.getByText(/datos iguales a tu pase de abordar/).first()).toBeVisible();
    expect(await controlesChicos(page)).toEqual([]);

    await aprobar(page);
    await expect.poll(async () => (await leerCaso(page, id)).caso.estado, { timeout: 60_000 }).toBe('enviado');
    await expect(page.getByText(/buzón de prueba/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test('EV-124 · sin causa informada la cifra aparece condicionada', async ({ page }) => {
    await iniciarVuelo(page);
    await responderCuatro(page, { causa: 'No me dijeron', eleccion: 'Viajar otro día' });
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta).toContainText('Si la causa es de la aerolínea, podrías tener derecho a al menos');
    await expect(tarjeta.locator('[data-formula]')).toHaveText('Si la causa es de la aerolínea: 25 % × $1,749.00 = $437.25');
    await expect(page.getByText(/si la causa les es atribuible/).first()).toBeVisible();
  });

  test('EV-74 · 2 a 4 horas: un descuento, no dinero; en oscuro sin infracciones serias', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await iniciarVuelo(page);
    await responderCuatro(page, { duracion: 'Más de 2 horas, menos de 4', eleccion: '' });
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$131.18');
    await expect(tarjeta).toContainText('de descuento para un vuelo posterior al mismo destino. Es un descuento, no dinero en efectivo.');
    await sinInfraccionesSerias(page, 'aprobación con descuento, oscuro');
    await capturar(page, { path: `${carpetaCapturas('v2-c8')}/aprobacion-descuento-375-oscuro.png`, fullPage: true });
  });

  test('EV-123 desde la interfaz: «4 horas exactas» no se convierte en otro tramo; sin cifra y con el artículo', async ({ page }) => {
    await iniciarVuelo(page);
    await responderCuatro(page, { duracion: '4 horas exactas', eleccion: '' });
    await expect(page.locator('[data-compensacion="sin-cifra"]').first()).toBeVisible({ timeout: 120_000 });
    await expect(page.locator('[data-cifra]')).toHaveCount(0);
    await expect(page.getByText('$131.18')).toHaveCount(0);
    await expect(page.getByText(/artículo 47 Bis/).first()).toBeVisible();
  });
});

// QA de la entrega: por la interfaz real, sin page.route sobre la subida.
test.describe('Vuelo por la interfaz real · elección manual', () => {
  test('pase de demo, «No es eso» y «Un pase de abordar»: la carta va a Aero Demo, nunca a una tienda', async ({ page }) => {
    test.setTimeout(300_000);
    await iniciarVuelo(page, { elegir: true });
    await responderCuatro(page);
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$437.25');
    await expect(page.getByText(/Aero Demo/).first()).toBeVisible();
    await expect(page.getByText(/Coppel|Tienda Centro/)).toHaveCount(0);
    await sinInfraccionesSerias(page, 'aprobación tras elección manual');
  });

  test('ticket de tienda con «Un pase de abordar»: no hay carta a la tienda; pide una foto del pase', async ({ page }) => {
    test.setTimeout(300_000);
    await iniciarVuelo(page, { foto: 'demo/mx/ticket-coppel.png', elegir: true });
    await expect(page.getByText(/Ticket de|Coppel/)).toHaveCount(0);
    await responderCuatro(page);
    await expect(page.getByText(/No reconocimos un pase de abordar en tu foto/)).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText(/Coppel/)).toHaveCount(0);
    await expect(page.locator('[data-compensacion]')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Subir otra foto/ }).or(page.getByRole('button', { name: /Subir otra foto/ })).first()).toBeVisible();
    await sinInfraccionesSerias(page, 'vuelo sin pase reconocido');
  });
});

