// Vuelos a 1280 px: la cifra al costado de la carta, en claro y oscuro, sin infracciones serias de axe.
import { expect, test } from '@playwright/test';
import { capturar, sinDesbordeHorizontal, sinInfraccionesSerias } from '../e2e-entrada/apoyo';
import { iniciarVuelo, responderCuatro } from './apoyo';
import { carpetaCapturas } from '../apoyo/capturas';

for (const esquema of ['light', 'dark'] as const) {
  test(`escritorio en ${esquema}: preguntas y aprobación del vuelo`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: esquema });
    await iniciarVuelo(page);
    await expect(page.getByRole('heading', { level: 1, name: '¿Cuánto pagaste por el boleto?' })).toBeVisible({ timeout: 60_000 });
    await sinInfraccionesSerias(page, `pregunta en ${esquema}`);
    await capturar(page, { path: `${carpetaCapturas('v2-c8')}/pregunta-1280-${esquema === 'light' ? 'claro' : 'oscuro'}.png` });
    await responderCuatro(page);
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$437.25');
    await sinInfraccionesSerias(page, `aprobación en ${esquema}`);
    await sinDesbordeHorizontal(page);
    await capturar(page, { path: `${carpetaCapturas('v2-c8')}/aprobacion-1280-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, fullPage: true });
  });
}
