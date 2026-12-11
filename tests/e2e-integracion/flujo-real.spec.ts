import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { CrearEntradaRespuesta, IniciarEntradaRespuesta } from '@/contracts';
import {
  approval, countdown, contarToques, grabarYDetener, leer, PERSONA, preparedSubscription,
  registerContact, RELATO, startWritten, unknownPhoto, upload,
} from './apoyo';

test('real claim: classify, three seconds, undo, manual type, team, API approval and sent', async ({ page }) => {
  await page.goto('/');
  const starts: string[] = [];
  let startedAt = 0;
  page.on('request', r => {
    if (/\/iniciar$/.test(new URL(r.url()).pathname)) { starts.push(r.url()); startedAt = Date.now(); }
  });
  await upload(page);
  await grabarYDetener(page);
  await expect(countdown(page)).toContainText(/Empezamos en [123]/);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await page.waitForTimeout(3_500);
  expect(starts).toEqual([]);
  await expect(page.getByText(/^Nota de voz lista/)).toBeVisible();
  await page.getByRole('button', { name: 'No es eso' }).click();
  await expect(page.getByRole('heading', { name: '¿Qué es esta foto?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Un pase de abordar|Un estado de cuenta/ })).toHaveCount(0);
  const chosenAt = Date.now();
  await page.getByRole('button', { name: /Un ticket o boleta/ }).click();
  await expect(countdown(page)).toBeVisible();
  await page.waitForURL(/\/caso\/[^/]+$/);
  expect(startedAt - chosenAt, 'The real iniciar request waits for the three-second undo window').toBeGreaterThanOrEqual(2_900);
  const id = new URL(page.url()).pathname.split('/').at(-1)!;
  await expect(page.getByRole('heading', { name: 'Tu equipo está trabajando' })).toBeVisible();
  await expect(approval(page)).toBeVisible({ timeout: 90_000 });
  expect(starts).toHaveLength(1);
  expect((await leer(page.request, id)).caso).toMatchObject({ persona: null, corridas: 1, estado: 'listo_para_aprobar' });
  // Complete the server half too; the separate R19 regression checks the actual UI request.
  const sent = await page.request.post(`/api/casos/${id}/aprobar`, { data: { cartaVersion: 1, persona: PERSONA } });
  expect(sent.status(), await sent.text()).toBe(200);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Listo. Tu reclamo fue enviado.' })).toBeVisible();
  expect((await leer(page.request, id)).caso).toMatchObject({ estado: 'enviado', persona: PERSONA });
});

test('real subscription: manual choice to preparada and Avísame aquí persists contact', async ({ page }) => {
  await page.goto('/');
  const id = await preparedSubscription(page);
  await registerContact(page, id);
  const repeated = await page.request.post(`/api/suscripciones/${id}/contacto`, { data: PERSONA });
  expect(repeated.status(), await repeated.text()).toBe(200);
});

test('real subscription classification starts without a relato and reaches preparada', async ({ page, request }) => {
  const created = await request.post('/api/entradas', { multipart: {
    foto: { name: 'cine-demo.png', mimeType: 'image/png', buffer: readFileSync('demo/suscripcion/bienvenida-cine-demo.png') },
  } });
  expect(created.status(), await created.text()).toBe(201);
  const entry = CrearEntradaRespuesta.parse(await created.json());
  expect(entry.clasificacion).toMatchObject({ tipo: 'suscripcion', confianza: 0.98 });
  const response = await request.post(`/api/entradas/${entry.id}/iniciar`, { multipart: {} });
  expect(response.status(), await response.text()).toBe(201);
  const started = IniciarEntradaRespuesta.parse(await response.json());
  expect(started.tipo).toBe('suscripcion');
  await page.goto(started.url);
  await expect(page.getByRole('button', { name: 'Avísame aquí' })).toBeVisible({ timeout: 90_000 });
  await registerContact(page, started.id);
});

test('R18: uncertain real classification requires a manual type; disabled paths stay rejected', async ({ request }) => {
  const created = await request.post('/api/entradas', { multipart: { foto: unknownPhoto(), zonaHoraria: 'America/Mexico_City' } });
  expect(created.status()).toBe(201);
  const entry = CrearEntradaRespuesta.parse(await created.json());
  expect(entry.clasificacion).toMatchObject({ tipo: 'otro', confianza: 0 });
  const path = `/api/entradas/${entry.id}/iniciar`;
  expect((await request.post(path, { multipart: { relato: RELATO } })).status()).toBe(409);
  expect((await request.post(path, { multipart: { tipoElegido: 'pase_abordar', relato: RELATO } })).status()).toBe(409);
  const started = await request.post(path, { multipart: { tipoElegido: 'boleta', relato: RELATO } });
  expect(started.status(), await started.text()).toBe(201);
  const result = IniciarEntradaRespuesta.parse(await started.json());
  const repeated = await request.post(path, { multipart: { tipoElegido: 'boleta', relato: RELATO } });
  expect(repeated.status()).toBe(200);
  expect(await repeated.json()).toEqual(result);
});

test('R19: remembered identity, six touches must actually send through the UI', async ({ page }, info) => {
  test.fail(true, 'PR #68: approval omits persona and currently returns 422 FALTA_PERSONA');
  const touches = await contarToques(page);
  await page.goto('/');
  await page.evaluate(p => localStorage.setItem('reclamo-listo:persona', JSON.stringify(p)), PERSONA);
  await upload(page);
  await grabarYDetener(page);
  await page.waitForURL(/\/caso\/[^/]+$/);
  await expect(approval(page)).toBeVisible({ timeout: 90_000 });
  const response = page.waitForResponse(r => /\/aprobar$/.test(new URL(r.url()).pathname));
  await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
  const result = await response;
  const app = await touches();
  await info.attach('touches-and-approval', { body: JSON.stringify({ app, cameraSystem: 2, total: app + 2, status: result.status(), request: result.request().postDataJSON(), response: await result.json() }), contentType: 'application/json' });
  expect(app + 2, 'Four observed app presses plus shutter and Use photo; native camera is not emulated').toBe(6);
  expect(result.status(), 'C3 approval must send the remembered identity').toBe(200);
  await expect(page.getByRole('heading', { name: 'Listo. Tu reclamo fue enviado.' })).toBeVisible();
});

test('R19: first visit, eight touches without preloaded identity', async ({ page }) => {
  test.fixme(true, 'PR #68: approval needs name/email, remembered identity and keyboard Next support');
  const touches = await contarToques(page);
  await page.goto('/');
  expect(await page.evaluate(() => localStorage.getItem('reclamo-listo:persona'))).toBeNull();
  await upload(page);
  await grabarYDetener(page);
  await page.waitForURL(/\/caso\/[^/]+$/);
  await expect(approval(page)).toBeVisible({ timeout: 90_000 });
  const name = page.getByLabel('Tu nombre', { exact: true });
  const email = page.getByLabel('Tu correo', { exact: true });
  await expect(name).toHaveValue('');
  await expect(email).toHaveValue('');
  await expect(name).toHaveAttribute('autocomplete', 'name');
  await expect(name).toHaveAttribute('enterkeyhint', 'next');
  await expect(email).toHaveAttribute('autocomplete', 'email');
  await name.click();
  await name.fill(PERSONA.nombre);
  await name.press('Enter'); // PR #68 maps mobile keyboard Next to the email field; R19 counts it.
  await expect(email).toBeFocused();
  await email.fill(PERSONA.correo);
  await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
  await expect(page.getByRole('heading', { name: 'Listo. Tu reclamo fue enviado.' })).toBeVisible();
  expect((await touches()) + 2).toBe(8);
});

test('R17: real datos preserves answers, rejects stale versions and does not spend another run', async ({ page }) => {
  await page.goto('/');
  await upload(page);
  const id = await startWritten(page);
  await expect(approval(page)).toBeVisible({ timeout: 90_000 });
  const before = (await leer(page.request, id)).caso;
  const response = await page.request.post(`/api/casos/${id}/datos`, { data: { respuestas: { pais: 'MX' }, versionEsperada: before.versionDatos } });
  expect(response.status(), await response.text()).toBe(200);
  const after = (await leer(page.request, id)).caso;
  expect(after).toMatchObject({ corridas: before.corridas, respuestas: { pais: 'MX' }, versionDatos: before.versionDatos + 1 });
  const stale = await page.request.post(`/api/casos/${id}/datos`, { data: { respuestas: { pais: 'MX' }, versionEsperada: before.versionDatos } });
  expect(stale.status()).toBe(409);
});
