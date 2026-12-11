// Apoyo de las pruebas de vuelos (corte C8). Pase de abordar ficticio de Aero Demo: sin logos ni colores
// de aerolíneas reales. Las rutas son las reales, con servicios falsos (USE_FAKES=1).
import { expect, type Page } from '@playwright/test';

export const RUTA_PASE = 'demo/vuelo/pase-abordar-aero-demo.png';
export const RELATO_VUELO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó muchísimo y nadie nos explicó nada.';
export const PERSONA = { nombre: 'Persona Demo', correo: 'persona.demo@example.com' };

/**
 * El cliente comprime toda foto y la sube como «ticket.jpg». El clasificador de prueba (USE_FAKES) no hace OCR:
 * reconoce el documento por el nombre del archivo. Aquí se restituye el nombre del pase en la subida, para que
 * la clasificación de prueba haga lo que hace la real al leer la imagen. Solo afecta al nombre del archivo.
 */
async function conNombreDelPase(page: Page): Promise<void> {
  await page.route('**/api/entradas', async route => {
    const cuerpo = route.request().postDataBuffer();
    if (!cuerpo) return route.continue();
    const nuevo = Buffer.from(cuerpo.toString('latin1').replace('filename="ticket.jpg"', 'filename="pase-abordar-aero-demo.jpg"'), 'latin1');
    await route.continue({ postData: nuevo });
  });
}

/** Foto del pase y relato escrito en la entrada única; termina en /caso/:id. */
export async function iniciarVuelo(page: Page, relato: string = RELATO_VUELO): Promise<string> {
  await conNombreDelPase(page);
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(relato);
  const selector = page.waitForEvent('filechooser');
  // En celular la puerta es «Tomar foto»; en escritorio, «Elegir archivo».
  await page.getByRole('button', { name: /^(Tomar foto|Elegir archivo)$/ }).first().click();
  await (await selector).setFiles(RUTA_PASE);
  await expect(page.getByText('Pase de abordar de Aero Demo, vuelo AD 214').first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /Hacer mi reclamo|Seguir/ }).first().click();
  await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 90_000 });
  return new URL(page.url()).pathname.split('/').pop()!;
}

/** Las cuatro respuestas de R17, una por pantalla. */
export async function responderCuatro(page: Page, o: { duracion?: string; causa?: string; eleccion?: string } = {}): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: '¿Cuánto pagaste por el boleto?' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('textbox', { name: /Precio del boleto/ }).fill('1,749.00');
  await page.getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Cuánto se retrasó tu vuelo?' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(o.duracion ?? 'Más de 4 horas') }).click();
  await expect(page.getByRole('heading', { level: 1, name: '¿Qué causa te dio la aerolínea?' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(o.causa ?? 'Falla técnica') }).click();
  if (o.eleccion !== '') {
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué prefieres?' })).toBeVisible();
    await page.getByRole('button', { name: new RegExp(o.eleccion ?? 'Mi dinero de vuelta') }).click();
  }
}

/** El relato sin fecha: el pase de prueba tampoco la trae, así que la corrida termina en FALTA_FECHA. */
export const RELATO_SIN_FECHA = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara se retrasó muchísimo y nadie nos explicó nada.';

/**
 * Pase sin fecha de punta a punta: cuatro respuestas, FALTA_FECHA, la pregunta de la fecha, un 400 simulado con
 * `campo: 'fechaVuelo'` (se marca y se enfoca), la fecha real por POST /datos y la aprobación con esa fecha.
 */
export async function paseSinFecha(page: Page, revisar: (nombre: string) => Promise<void>): Promise<void> {
  await iniciarVuelo(page, RELATO_SIN_FECHA);
  await responderCuatro(page);
  const titulo = page.getByRole('heading', { level: 1, name: '¿Qué día era tu vuelo?' });
  await expect(titulo).toBeVisible({ timeout: 90_000 });
  const campo = page.getByLabel('Fecha del vuelo');
  await expect(campo).toHaveAttribute('type', 'date');
  await expect(page.getByText(/No la encontramos en tu pase de abordar/)).toBeVisible();
  const alto = await campo.evaluate(el => el.getBoundingClientRect().height);
  expect(alto).toBeGreaterThanOrEqual(44);
  await revisar('fecha');

  // Primer envío: el servidor rechaza la fecha (simulado) y el campo queda marcado y con el foco.
  let simulado = false;
  await page.route('**/api/casos/*/datos', async route => {
    if (simulado) return route.continue();
    simulado = true;
    await route.fulfill({ status: 400, contentType: 'application/json',
      body: JSON.stringify({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el dato indicado.', campo: 'fechaVuelo' } }) });
  });
  await campo.fill('2026-12-05');
  await page.getByRole('button', { name: 'Seguir' }).click();
  await expect(campo).toHaveAttribute('aria-invalid', 'true');
  await expect(campo).toBeFocused();
  await expect(campo).toHaveValue('2026-12-05');
  await expect(page.getByText('Pregunta 1 de 1')).toBeVisible();
  await expect(page.getByText('Revisa la fecha: tiene que ser un día que ya pasó.')).toBeVisible();
  await revisar('fecha-error');

  // Segundo envío: llega a la API real con respuestas.fechaVuelo.
  const peticion = page.waitForRequest(r => r.url().endsWith('/datos') && r.method() === 'POST');
  await campo.fill('2026-12-05');
  await page.getByRole('button', { name: 'Seguir' }).click();
  expect((await peticion).postDataJSON()).toMatchObject({ respuestas: { fechaVuelo: '2026-12-05' } });
  await expect(page.locator('[data-compensacion="con-cifra"]').first()).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(/5 de diciembre de 2026/).first()).toBeVisible();
  await revisar('aprobacion');
}

