// /app con ENTRADA_UNICA=1: la misma entrada que el héroe de la landing, sin las secciones de marketing.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('La app y la landing con la entrada única', () => {
  test('«Abrir la app» lleva a /app: la entrada, sin la landing', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Conoce a quienes llevan tu caso.' })).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'Abrir la app' }).click();
    await expect(page).toHaveURL(/\/app$/);

    await expect(page.getByRole('heading', { level: 1, name: '¿Qué te pasó hoy?' })).toBeVisible();
    await expect(page.getByRole('button', { name: /subir una foto/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hablarlo' })).toBeVisible();
    await expect(page.getByText('Tu equipo está listo para tu caso.')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Ver mis casos' })).toHaveAttribute('href', '/mis-casos');
    await expect(page.getByRole('heading', { name: 'Conoce a quienes llevan tu caso.' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Mira cómo trabaja tu equipo' })).toHaveCount(0);
  });

  test('la landing conserva la entrada del héroe y enlaza a la guía', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué te pasó hoy?' })).toBeVisible();
    await expect(page.getByRole('button', { name: /subir una foto/i }).first()).toBeVisible();
    const enlace = page.getByRole('main').getByRole('link', { name: 'Ver cómo funciona, paso a paso' });
    await expect(enlace).toHaveAttribute('href', '/guia');
    await enlace.click();
    await expect(page).toHaveURL(/\/guia$/);
    // Con PLAZOS y SUSCRIPCIONES encendidas (y sin VUELOS ni COBROS), la guía describe solo esos caminos.
    await expect(page.getByRole('heading', { level: 3, name: 'Suscripción o prueba gratis' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Plazos: guardar tus fechas límite' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Vuelo retrasado o cancelado' })).toHaveCount(0);
  });

  for (const esquema of ['light', 'dark'] as const) {
    test(`axe WCAG A/AA sin infracciones en /, /app y /guia (${esquema})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      for (const ruta of ['/', '/app', '/guia']) {
        await page.goto(ruta);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // Se mide el estado final: en la landing, el héroe entra en secuencia y a medio fundido el contraste es menor.
        if (ruta === '/') await expect(page.locator('html')).toHaveAttribute('data-rl-mov', 'listo');
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), ruta).toEqual([]);
      }
    });
  }
});
