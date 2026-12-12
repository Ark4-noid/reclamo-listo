import { expect, test } from '@playwright/test';
import { approval, approveThroughUi, countdown, grabarYDetener, PERSONA, preparedSubscription, registerContact, scan, startWritten, upload } from './apoyo';

test('axe: countdown and undo with the real upload', async ({ page }, info) => {
  await page.goto('/');
  await upload(page);
  await grabarYDetener(page);
  await expect(countdown(page)).toBeVisible();
  // Hold Date.now, not timers/network: axe can finish before the three-second navigation.
  await page.clock.setFixedTime(await page.evaluate(() => Date.now()));
  await scan(page, info, 'countdown');
  await expect(countdown(page)).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(countdown(page)).toHaveCount(0);
  await scan(page, info, 'undone');
});

test('axe: real claim screens, including team, approval and sent', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await scan(page, info, 'entry');
  await upload(page);
  await page.getByRole('button', { name: 'No es eso' }).click();
  await scan(page, info, 'type-question');
  await page.getByRole('button', { name: /Un ticket o boleta/ }).click();
  await startWritten(page);
  await expect(page.getByRole('heading', { name: 'Tu equipo está en tu caso.' })).toBeVisible();
  await scan(page, info, 'team');
  await expect(approval(page)).toBeVisible({ timeout: 90_000 });
  await scan(page, info, 'approval');
  await page.getByLabel('Tu nombre', { exact: true }).fill(PERSONA.nombre);
  await page.getByLabel('Tu correo', { exact: true }).fill(PERSONA.correo);
  await approveThroughUi(page);
  await scan(page, info, 'sent');
});

test('axe: prepared subscription and registered reminder', async ({ page }, info) => {
  await page.goto('/');
  const id = await preparedSubscription(page);
  await scan(page, info, 'prepared');
  await registerContact(page, id);
  await scan(page, info, 'watching');
});
