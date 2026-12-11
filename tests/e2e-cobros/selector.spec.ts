// QA de la entrega: el estado de cuenta de demo entra por el selector real de la interfaz, sin crear la entrada por API
// ni reescribir la subida. El navegador reduce la foto a «ticket.jpg»; los dobles la reconocen por sus medidas.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const FOTO = 'demo/mx/estado-cuenta-banco-demo.png';
const RELATO = 'Me cobraron dos veces en Tienda Centro, quiero que me devuelvan uno.';

async function sinInfraccionesSerias(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  const serias = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(serias.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Relato y foto en la entrada única; con `elegir`, «No es eso» y «Un estado de cuenta». Termina en /caso/:id. */
async function entrarPorSelector(page: Page, o: { elegir?: boolean } = {}): Promise<string> {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(RELATO);
  const selector = page.waitForEvent('filechooser');
  // En celular la puerta es «Tomar foto»; en escritorio, «Elegir archivo».
  await page.getByRole('button', { name: /^(Tomar foto|Elegir archivo)$/ }).first().click();
  await (await selector).setFiles(FOTO);
  if (o.elegir) {
    await page.getByRole('button', { name: 'No es eso' }).click({ timeout: 30_000 });
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();
    await page.getByRole('button', { name: /Un estado de cuenta/ }).click();
  } else {
    // Sin corregir nada: la clasificación automática ya dice estado de cuenta, nunca un ticket de tienda.
    await expect(page.getByText('Estado de cuenta de Banco Demo').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Ticket de Tienda Centro|8,999/)).toHaveCount(0);
  }
  // El doble del clasificador mira bytes de la imagen para el país: si pregunta, la persona confirma México.
  const mexico = page.getByRole('button', { name: 'Compré en México' });
  const seguir = page.getByRole('button', { name: /Hacer mi reclamo|Seguir/ }).first();
  await expect(seguir.or(mexico).first()).toBeVisible({ timeout: 30_000 });
  if (await mexico.isVisible()) await mexico.click();
  if (await seguir.isVisible().catch(() => false)) await seguir.click();
  await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 90_000 });
  return new URL(page.url()).pathname.split('/').pop()!;
}

async function leerCaso(request: APIRequestContext, id: string) {
  const r = await request.get(`/api/casos/${id}`);
  expect(r.ok()).toBe(true);
  return (await r.json()).caso;
}

for (const elegir of [false, true]) {
  test(`por el selector real (${elegir ? 'corrección manual' : 'clasificación automática'}): carta a Tienda Centro por $1,299.00, nunca un ticket por 8999`, async ({ page, request }) => {
    test.setTimeout(300_000);
    const id = await entrarPorSelector(page, { elegir });
    expect((await leerCaso(request, id)).tipo).toBe('cobro');
    await expect(page.getByRole('heading', { name: '¿Cuál de estos cobros quieres reclamar?' })).toBeVisible({ timeout: 90_000 });
    await page.getByRole('checkbox', { name: /^Movimiento 4: Tienda Centro/ }).check();
    await page.getByRole('button', { name: 'Reclamar estos cobros' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Encontramos el cobro repetido' })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByText('Dos cobros de $1,299.00 de Tienda Centro')).toBeVisible();
    await expect(page.getByText(/8,999|8999/)).toHaveCount(0);
    await sinInfraccionesSerias(page);
    const caso = await leerCaso(request, id);
    expect(caso.cobro).toMatchObject({ via: 'comercio', montoReclamado: 1299, senalados: [4] });
    const carta = JSON.stringify(caso.carta);
    expect(caso.carta.destinatario).toContain('Tienda Centro');
    expect(caso.carta.bloqueCompra).toContain('1,299.00');
    expect(carta).not.toMatch(/8,?999/);
  });
}
