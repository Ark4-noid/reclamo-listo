// La página de confirmación a 1280 px, en claro y en oscuro, con axe y teclado.
import { expect, test } from '@playwright/test';
import { leer } from '../e2e/apoyo/caso';
import { casoEnviado, ruta, sinInfraccionesSerias, suscripcionVigilando } from './apoyo';

for (const esquema of ['light', 'dark'] as const) {
  test(`reclamo a 1280 px en ${esquema}: axe, foco visible y confirmación con el teclado`, async ({ page, request, baseURL }) => {
    await page.emulateMedia({ colorScheme: esquema });
    const { caso, correo } = await casoEnviado(request, baseURL!);
    await page.goto(ruta(correo.botones[1].url));
    await expect(page.getByRole('radio', { name: /No me han respondido/ })).toBeChecked();
    await sinInfraccionesSerias(page);
    await page.screenshot({ path: test.info().outputPath(`confirmar-reclamo-${esquema}.png`), fullPage: true });

    // Teclado: el grupo de opciones recibe el foco en la marcada; las flechas cambian la opción.
    await page.getByRole('radio', { name: /No me han respondido/ }).focus();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('radio', { name: /Sí, se resolvió/ })).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Confirmar' })).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL(`**/caso/${caso.id}`);
    expect((await leer(request, caso.id)).caso.estado).toBe('resuelto');
  });

  test(`suscripción a 1280 px en ${esquema}: axe sin infracciones serias`, async ({ page, request, baseURL }) => {
    await page.emulateMedia({ colorScheme: esquema });
    const { correo } = await suscripcionVigilando(request, baseURL!);
    await page.goto(ruta(correo.botones[1].url));
    await expect(page.getByRole('radio', { name: /^Mantener/ })).toBeChecked();
    await sinInfraccionesSerias(page);
    await page.screenshot({ path: test.info().outputPath(`confirmar-suscripcion-${esquema}.png`), fullPage: true });
  });
}

test('estados sin confirmación a 1280 px: inválido y con salida clara', async ({ page }) => {
  await page.goto('/a/esto-no-es-un-token');
  await expect(page.getByRole('heading', { level: 1, name: 'Este enlace no es válido.' })).toBeVisible();
  await sinInfraccionesSerias(page);
  await expect(page.getByRole('navigation')).toHaveCount(0); // marco común sin navegación
});
