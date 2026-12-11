import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { CrearEntradaRespuesta, IniciarEntradaRespuesta, SuscripcionConEventos } from '@/contracts';
import { leer, PERSONA, RELATO, RUTA_TICKET } from '../e2e/apoyo/caso';

export { leer, PERSONA, RELATO, RUTA_TICKET };
export { contarToques, grabarYDetener } from '../e2e-entrada/apoyo';
export const countdown = (page: Page) => page.getByRole('status').filter({ hasText: /Empezamos en/ });
export const approval = (page: Page) => page.getByRole('heading', { name: 'Tu reclamo está listo. Revísalo.' });

/** Real upload, including the browser's image reduction. No intercepted application routes. */
export async function upload(page: Page): Promise<void> {
  const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/entradas' && r.request().method() === 'POST');
  const chooser = page.waitForEvent('filechooser');
  const mobile = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  await page.getByRole('button', { name: mobile ? 'Tomar foto' : 'Elegir archivo', exact: true }).click();
  await (await chooser).setFiles(RUTA_TICKET);
  const result = await response;
  expect(result.status(), await result.text()).toBe(201);
  expect(CrearEntradaRespuesta.parse(await result.json()).clasificacion).toMatchObject({ tipo: 'boleta', pais: 'MX', confianza: 0.98 });
  await expect(page.getByText('Foto leída')).toBeVisible();
}

export async function startWritten(page: Page): Promise<string> {
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(RELATO);
  const response = page.waitForResponse(r => /\/api\/entradas\/[^/]+\/iniciar$/.test(new URL(r.url()).pathname));
  await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
  const result = await response;
  expect(result.status(), await result.text()).toBe(201);
  const started = IniciarEntradaRespuesta.parse(await result.json());
  await expect(page).toHaveURL(new RegExp(`${started.url}$`));
  return started.id;
}

export async function preparedSubscription(page: Page): Promise<string> {
  // USE_FAKES classifies by filename; image reduction currently calls every image ticket.jpg.
  // Choose the real manual subscription branch, instead of fabricating a response.
  await upload(page);
  await page.getByRole('button', { name: 'No es eso' }).click();
  await expect(page.getByRole('heading', { name: '¿Qué es esta foto?' })).toBeVisible();
  const response = page.waitForResponse(r => /\/api\/entradas\/[^/]+\/iniciar$/.test(new URL(r.url()).pathname));
  await page.getByRole('button', { name: /Una suscripción/ }).click();
  await expect(countdown(page)).toBeVisible();
  const result = await response;
  expect(result.status(), await result.text()).toBe(201);
  const started = IniciarEntradaRespuesta.parse(await result.json());
  expect(started.tipo).toBe('suscripcion');
  await expect(page).toHaveURL(new RegExp(`${started.url}$`));
  await expect(page.getByRole('button', { name: 'Avísame aquí' })).toBeVisible({ timeout: 90_000 });
  const read = await page.request.get(`/api/suscripciones/${started.id}`);
  expect(SuscripcionConEventos.parse(await read.json()).suscripcion).toMatchObject({ estado: 'preparada', persona: null, aviso: null, corridas: 1 });
  return started.id;
}

export async function registerContact(page: Page, id: string): Promise<void> {
  await page.getByLabel('Tu nombre', { exact: true }).fill(PERSONA.nombre);
  await page.getByLabel('¿A qué correo te avisamos?').fill(PERSONA.correo);
  const response = page.waitForResponse(r => new URL(r.url()).pathname === `/api/suscripciones/${id}/contacto`);
  await page.getByRole('button', { name: 'Avísame aquí' }).click();
  const result = await response;
  expect(result.status(), await result.text()).toBe(200);
  await expect(page.getByRole('button', { name: 'Avísame aquí' })).toHaveCount(0);
  const read = await page.request.get(`/api/suscripciones/${id}`);
  expect(SuscripcionConEventos.parse(await read.json()).suscripcion).toMatchObject({
    estado: 'vigilando', persona: PERSONA, aviso: { para: 'tienda-demo@example.com' },
  });
}

export async function scan(page: Page, info: TestInfo, name: string): Promise<void> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await info.attach(`axe-${name}`, { body: JSON.stringify(result), contentType: 'application/json' });
  expect.soft(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'), name).toEqual([]);
}

/** Valid image with a filename that exercises the server's unknown-document fake. */
export function unknownPhoto() {
  return { name: 'paisaje.png', mimeType: 'image/png', buffer: readFileSync(RUTA_TICKET) };
}
