// Vuelos México de punta a punta, con VUELOS=1 (07, R12, R17). EV-73, EV-78, EV-82, EV-124 y EV-127 en su parte
// de interfaz: foto o relato → cuatro respuestas → una sola corrida → compensación con fórmula → aprobar → enviado.
import { expect, test, type Page } from '@playwright/test';
import { capturar, controlesChicos, sinDesbordeHorizontal, sinInfraccionesSerias } from '../e2e-entrada/apoyo';
import { PERSONA, iniciarVuelo, responderCuatro } from './apoyo';

async function leerCaso(page: Page, id: string) {
  const r = await page.request.get(`/api/casos/${id}`);
  expect(r.status()).toBe(200);
  return (await r.json()) as { caso: { estado: string; corridas: number; enviosDatos: number; carta: { version: number } | null; vuelo: { precioOrigen: string } | null } };
}

/** Aprueba desde la pantalla; si la aprobación aún no pide nombre y correo (C3, R5), envía la persona por la API. */
async function aprobar(page: Page, id: string): Promise<void> {
  const nombre = page.getByRole('textbox', { name: /Tu nombre/ });
  if (await nombre.count() > 0) {
    await nombre.fill(PERSONA.nombre);
    await page.getByRole('textbox', { name: /Tu correo/ }).fill(PERSONA.correo);
    await page.getByRole('button', { name: 'Aprobar y enviar' }).first().click();
  } else {
    const { caso } = await leerCaso(page, id);
    const r = await page.request.post(`/api/casos/${id}/aprobar`, { data: { cartaVersion: caso.carta!.version, persona: PERSONA } });
    expect(r.status(), await r.text()).toBe(200);
    await page.reload();
  }
}

test.describe('Vuelo retrasado · celular', () => {
  test('EV-127 · EV-73 · EV-82: cuatro respuestas, una corrida, cifra con fórmula, aprobar y enviado', async ({ page }) => {
    const id = await iniciarVuelo(page);

    // R17: el equipo no trabaja hasta tener los cuatro datos.
    await expect(page.getByRole('heading', { level: 1, name: '¿Cuánto pagaste por el boleto?' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Pregunta 1 de 4')).toBeVisible();
    expect((await leerCaso(page, id)).caso.corridas).toBe(0);
    await sinInfraccionesSerias(page, 'pregunta de precio');
    expect(await controlesChicos(page)).toEqual([]);
    await sinDesbordeHorizontal(page);
    await responderCuatro(page);

    // Compensación: «podrías tener derecho a al menos», la cifra, la fórmula y la ley con su fuente.
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta).toContainText('Podrías tener derecho a al menos');
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$437.25');
    await expect(tarjeta.locator('[data-formula]')).toHaveText('25 % × $1,749.00 = $437.25');
    await expect(tarjeta).toContainText('además del reintegro de tu boleto ($1,749.00)');
    await expect(tarjeta.getByRole('link', { name: /Ver la ley/ })).toHaveAttribute('href', /ordenjuridico\.gob\.mx/);
    await expect(page.locator('[data-condicion]').first()).toContainText('Aplica si la causa es de la aerolínea');
    await expect(page.getByText('no inferior a $437.25').first()).toBeVisible();
    await expect(page.getByText('Aero Demo es una aerolínea de demostración. No existe.').first()).toBeVisible();

    const { caso } = await leerCaso(page, id);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, enviosDatos: 1, vuelo: { precioOrigen: 'persona' } });
    await sinInfraccionesSerias(page, 'aprobación del vuelo');
    await sinDesbordeHorizontal(page);
    await capturar(page, { path: 'docs/capturas/v2-c8/aprobacion-375-claro.png', fullPage: true });

    await aprobar(page, id);
    await expect.poll(async () => (await leerCaso(page, id)).caso.estado, { timeout: 60_000 }).toBe('enviado');
    await expect(page.getByText(/buzón de prueba/i).first()).toBeVisible({ timeout: 30_000 });
  });

  test('EV-124 · sin causa informada la cifra aparece condicionada', async ({ page }) => {
    await iniciarVuelo(page);
    await responderCuatro(page, { causa: 'No me dijeron', eleccion: 'Viajar otro día' });
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta).toContainText('Si la causa es de la aerolínea, podrías tener derecho a al menos');
    await expect(tarjeta.locator('[data-formula]')).toHaveText('Si la causa es de la aerolínea: 25 % × $1,749.00 = $437.25');
    await expect(page.getByText(/si la causa les es atribuible/).first()).toBeVisible();
  });

  test('EV-74 · 2 a 4 horas: un descuento, no dinero; en oscuro sin infracciones serias', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await iniciarVuelo(page);
    await responderCuatro(page, { duracion: 'Más de 2 horas, menos de 4', eleccion: '' });
    const tarjeta = page.locator('[data-compensacion="con-cifra"]').first();
    await expect(tarjeta).toBeVisible({ timeout: 120_000 });
    await expect(tarjeta.locator('[data-cifra]')).toHaveText('$131.18');
    await expect(tarjeta).toContainText('de descuento para un vuelo posterior al mismo destino. Es un descuento, no dinero en efectivo.');
    await sinInfraccionesSerias(page, 'aprobación con descuento, oscuro');
    await capturar(page, { path: 'docs/capturas/v2-c8/aprobacion-descuento-375-oscuro.png', fullPage: true });
  });

  test('EV-123 desde la interfaz: «4 horas exactas» no se convierte en otro tramo; sin cifra y con el artículo', async ({ page }) => {
    await iniciarVuelo(page);
    await responderCuatro(page, { duracion: '4 horas exactas', eleccion: '' });
    await expect(page.locator('[data-compensacion="sin-cifra"]').first()).toBeVisible({ timeout: 120_000 });
    await expect(page.locator('[data-cifra]')).toHaveCount(0);
    await expect(page.getByText('$131.18')).toHaveCount(0);
    await expect(page.getByText(/artículo 47 Bis/).first()).toBeVisible();
  });
});

