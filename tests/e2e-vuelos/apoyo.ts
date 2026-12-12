// Apoyo de las pruebas de vuelos (corte C8). Pase de abordar ficticio de Aero Demo: sin logos ni colores
// de aerolíneas reales. Las rutas son las reales, con servicios falsos (USE_FAKES=1).
import { expect, type Page } from '@playwright/test';

export const RUTA_PASE = 'demo/vuelo/pase-abordar-aero-demo.png';
/** El mismo pase, sin la fecha impresa (y 2 px más alto, para que los dobles lo distingan por contenido). */
export const RUTA_PASE_SIN_FECHA = 'demo/vuelo/pase-abordar-aero-demo-sin-fecha.png';
export const RELATO_VUELO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó muchísimo y nadie nos explicó nada.';
export const PERSONA = { nombre: 'Persona Demo', correo: 'persona.demo@example.com' };

/**
 * Foto y relato en la entrada única, por la interfaz real (sin reescribir el nombre del archivo: el cliente la sube
 * como «ticket.jpg» y los dobles la reconocen por contenido). Con `elegir`, el camino de QA: «No es eso» y la
 * elección manual. Termina en /caso/:id.
 */
export async function iniciarVuelo(page: Page, o: { foto?: string; elegir?: boolean ; relato?: string } = {}): Promise<string> {
  await page.goto('/');
  // Marca 2.0: en el primer paso el campo de texto aparece al tocar «Escribirlo».
  await page.getByRole('button', { name: 'Escribirlo', exact: true }).click();
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(o.relato ?? RELATO_VUELO);
  const selector = page.waitForEvent('filechooser');
  // En celular la puerta es «Tomar o subir una foto»; en escritorio, «Subir una foto».
  await page.getByRole('button', { name: /^(Tomar o subir una foto|Subir una foto)$/ }).first().click();
  await (await selector).setFiles(o.foto ?? RUTA_PASE);
  if (o.elegir) {
    await page.getByRole('button', { name: 'No es eso' }).click({ timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();
    await page.getByRole('button', { name: /Un pase de abordar/ }).click();
  } else {
    await expect(page.getByText('Pase de abordar de Aero Demo, vuelo AD 214').first()).toBeVisible({ timeout: 30_000 });
  }
  const seguir = page.getByRole('button', { name: /Hacer mi reclamo|Seguir/ }).first();
  if (await seguir.isVisible().catch(() => false)) await seguir.click();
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
  await iniciarVuelo(page, { relato: RELATO_SIN_FECHA, foto: RUTA_PASE_SIN_FECHA });
  await responderCuatro(page);
  const titulo = page.getByRole('heading', { level: 1, name: '¿Qué día era tu vuelo?' });
  await expect(titulo).toBeVisible({ timeout: 90_000 });
  const campo = page.getByLabel('Fecha del vuelo');
  await expect(campo).toHaveAttribute('type', 'date');
  await expect(page.getByText(/No la encontramos en tu pase de abordar/)).toBeVisible();
  const alto = await campo.evaluate(el => el.getBoundingClientRect().height);
  expect(alto).toBeGreaterThanOrEqual(44);
  await revisar('fecha');

  // Una fecha anterior al año 2000 no se envía: el campo lo dice y deja corregir.
  await campo.fill('1999-12-31');
  await page.getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByText('Elige una fecha desde el año 2000.')).toBeVisible();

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
  await expect(page.getByText('Revisa la fecha: tiene que ser un día que ya pasó, desde el año 2000.')).toBeVisible();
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

