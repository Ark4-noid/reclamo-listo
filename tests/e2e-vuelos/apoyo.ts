// Apoyo de las pruebas de vuelos (corte C8). Pase de abordar ficticio de Aero Demo: sin logos ni colores
// de aerolíneas reales. Las rutas son las reales, con servicios falsos (USE_FAKES=1).
import { expect, type Page } from '@playwright/test';

export const RUTA_PASE = 'demo/vuelo/pase-abordar-aero-demo.png';
export const RELATO_VUELO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó muchísimo y nadie nos explicó nada.';
export const PERSONA = { nombre: 'Persona Demo', correo: 'persona.demo@example.com' };

/**
 * Foto y relato en la entrada única, por la interfaz real (sin reescribir el nombre del archivo: el cliente la sube
 * como «ticket.jpg» y los dobles la reconocen por contenido). Con `elegir`, el camino de QA: «No es eso» y la
 * elección manual. Termina en /caso/:id.
 */
export async function iniciarVuelo(page: Page, o: { foto?: string; elegir?: boolean } = {}): Promise<string> {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(RELATO_VUELO);
  const selector = page.waitForEvent('filechooser');
  // En celular la puerta es «Tomar foto»; en escritorio, «Elegir archivo».
  await page.getByRole('button', { name: /^(Tomar foto|Elegir archivo)$/ }).first().click();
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
