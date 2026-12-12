import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { AprobarRespuesta, CrearEntradaRespuesta, IniciarEntradaRespuesta, SuscripcionConEventos } from '@/contracts';
import { leer, PERSONA, RELATO, RUTA_TICKET } from '../e2e/apoyo/caso';

export { leer, PERSONA, RELATO, RUTA_TICKET };
export { grabarYDetener } from '../e2e-entrada/apoyo';
export const countdown = (page: Page) => page.getByRole('status').filter({ hasText: /Empezamos en/ });
export const approval = (page: Page) => page.getByRole('heading', { name: 'Tu carta está lista.' });

/** Observe the browser events themselves; native camera actions are recorded separately as modeled. */
interface TouchEvidence { kind: string; control: string }

export async function recordTouchDetails(page: Page): Promise<() => Promise<TouchEvidence[]>> {
  await page.addInitScript(() => {
    const key = 'prueba:toques-detalle';
    const record = (kind: string, control: Element) => {
      const events = JSON.parse(sessionStorage.getItem(key) ?? '[]') as TouchEvidence[];
      events.push({ kind, control: control.getAttribute('aria-label') || control.getAttribute('name') || control.textContent?.trim() || control.tagName });
      sessionStorage.setItem(key, JSON.stringify(events));
    };
    document.addEventListener('pointerdown', event => {
      const control = (event.target as Element | null)?.closest('button, a[href], input, textarea, select, label, summary');
      if (control) record('pointerdown', control);
    }, true);
    document.addEventListener('keydown', event => {
      const control = (event.target as Element | null)?.closest('input, textarea');
      if (control && (event.key === 'Enter' || event.key === 'Tab')) record(event.key, control);
    }, true);
  });
  return () => page.evaluate(() => JSON.parse(sessionStorage.getItem('prueba:toques-detalle') ?? '[]') as TouchEvidence[]);
}

/** Click the actual approval control and verify both the request and persisted sent case. */
export async function approveThroughUi(page: Page) {
  const id = new URL(page.url()).pathname.split('/').at(-1)!;
  expect((await leer(page.request, id)).caso).toMatchObject({ estado: 'listo_para_aprobar', persona: null });
  const pending = page.waitForResponse(r => new URL(r.url()).pathname === `/api/casos/${id}/aprobar` && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
  const response = await pending;
  expect(response.status(), await response.text()).toBe(200);
  const payload: unknown = response.request().postDataJSON();
  expect(payload).toEqual({ cartaVersion: 1, persona: PERSONA });
  const result = AprobarRespuesta.parse(await response.json());
  expect(result.caso).toMatchObject({ id, estado: 'enviado', persona: PERSONA, pais: 'MX' });
  await expect(page.getByRole('heading', { name: 'Tu carta va en camino.' })).toBeVisible();
  expect((await leer(page.request, id)).caso).toMatchObject({ estado: 'enviado', persona: PERSONA });
  return { status: response.status(), request: payload, state: result.caso.estado };
}

/** Real upload, including the browser's image reduction. No intercepted application routes. */
export async function upload(page: Page): Promise<void> {
  const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/entradas' && r.request().method() === 'POST');
  const chooser = page.waitForEvent('filechooser');
  const mobile = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  await page.getByRole('button', { name: mobile ? 'Tomar o subir una foto' : 'Subir una foto', exact: true }).click();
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
  await expect.poll(() => page.locator('main').evaluate(root =>
    Array.from(root.querySelectorAll('.animate-aparecer')).every(element => getComputedStyle(element).opacity === '1'),
  ), { message: `Screen fade settled before axe: ${name}`, timeout: 10_000 }).toBe(true);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await info.attach(`axe-${name}`, { body: JSON.stringify(result), contentType: 'application/json' });
  expect.soft(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'), name).toEqual([]);
}

/**
 * A real photo that is not a document: a drawn landscape (gradient sky, sun and hills, no text).
 * It must not reuse the bytes of a demo document: the fake classifier recognizes those by content
 * before it looks at the filename, so a ticket renamed «paisaje.png» is still a ticket.
 */
export const RUTA_PAISAJE = 'tests/fixtures/paisaje.png';
export function unknownPhoto() {
  return { name: 'paisaje.png', mimeType: 'image/png', buffer: readFileSync(RUTA_PAISAJE) };
}
