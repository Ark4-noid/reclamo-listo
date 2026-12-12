// QA del 12-12, N2: una dirección que no existe muestra el 404 del sitio, en español, con navegación y enlace al inicio.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('una ruta que no existe muestra el 404 del sitio, con navegación y salida al inicio', async ({ page }) => {
  const respuesta = await page.goto('/esta-pagina-no-existe');
  expect(respuesta?.status()).toBe(404);

  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeVisible();
  await expect(page.getByText('This page could not be found')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Principal' }).first()).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Ver mis casos' })).toHaveAttribute('href', '/mis-casos');

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByRole('main').getByRole('link', { name: 'Ir al inicio' }).click();
  await expect(page).toHaveURL(/\/$/);
});
