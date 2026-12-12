// QA de la entrega: el estado de cuenta de demo entra por el selector real de la interfaz, sin crear la entrada por API
// ni reescribir la subida. El navegador reduce la foto a «ticket.jpg»; los dobles la reconocen por sus medidas.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const FOTO = 'demo/mx/estado-cuenta-banco-demo.png';
const RELATO = 'Me cobraron dos veces en Tienda Centro, quiero que me devuelvan uno.';

async function sinInfraccionesSerias(page: Page) {
  // Se mide el estado final: un fundido de entrada o la transición de color al cambiar de tema dejan, por unos
  // cuadros, un contraste menor que el real. Solo se esperan las animaciones cortas: ni el parpadeo de los
  // personajes (no termina nunca) ni una cuenta regresiva (dura segundos y la pantalla cambia al terminar).
  await page.waitForFunction(() => document.getAnimations().every(a => {
    const fin = Number(a.effect?.getComputedTiming().endTime ?? 0);
    return a.playState !== 'running' || !Number.isFinite(fin) || fin > 1500;
  }));
  const r = await new AxeBuilder({ page }).analyze();
  const serias = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(serias.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Relato y foto en la entrada única; con `elegir`, «No es eso» y «Un estado de cuenta». Termina en /caso/:id. */
async function entrarPorSelector(page: Page, o: { elegir?: boolean } = {}): Promise<string> {
  await page.goto('/');
  // Marca 2.0: en el primer paso el campo de texto aparece al tocar «Escribirlo».
  await page.getByRole('button', { name: 'Escribirlo', exact: true }).click();
  await page.getByRole('textbox', { name: 'Cuéntanos qué pasó' }).fill(RELATO);
  const selector = page.waitForEvent('filechooser');
  // En celular la puerta es «Tomar o subir una foto»; en escritorio, «Subir una foto».
  await page.getByRole('button', { name: /^(Tomar o subir una foto|Subir una foto)$/ }).first().click();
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
  // La imagen trae Ciudad de México y MXN: México por documento, sin preguntar «¿Dónde fue?» en ninguna zona.
  const seguir = page.getByRole('button', { name: /Hacer mi reclamo|Seguir/ }).first();
  await expect(seguir).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/¿Dónde fue\?/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Compré en México' })).toHaveCount(0);
  await seguir.click();
  await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 90_000 });
  return new URL(page.url()).pathname.split('/').pop()!;
}

async function leerCaso(request: APIRequestContext, id: string) {
  const r = await request.get(`/api/casos/${id}`);
  expect(r.ok()).toBe(true);
  return (await r.json()).caso;
}

const CASOS = [
  { elegir: false, zona: 'America/Mexico_City' },
  { elegir: true, zona: 'America/Mexico_City' },
  { elegir: false, zona: 'America/Santiago' },
] as const;

for (const { elegir, zona } of CASOS) test.describe(zona, () => {
  test.use({ timezoneId: zona });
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
    // Con año y fecha de corte impresos, el plazo con el banco sale confirmado: 90 días desde el corte (R14).
    await expect(page.getByText('(90 días naturales desde la fecha de corte).')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/estimaci[oó]n/i);
    expect(caso.cobro).toMatchObject({ via: 'comercio', montoReclamado: 1299, senalados: [4], fechaCorte: '2026-11-30', limite: '2027-02-28' });
    const carta = JSON.stringify(caso.carta);
    expect(caso.carta.destinatario).toContain('Tienda Centro');
    expect(caso.carta.bloqueCompra).toContain('1,299.00');
    expect(carta).not.toMatch(/8,?999/);
  });
});
