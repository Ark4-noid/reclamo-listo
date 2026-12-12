// Entrada única en escritorio (1280 px, ratón): arrastrar, pegar con Ctrl+V, dos columnas.
import { expect, test, type Page } from '@playwright/test';
import { TICKET, capturar, escribirRelato, simularEntrada, sinDesbordeHorizontal, sinInfraccionesSerias } from './apoyo';
import { carpetaCapturas } from '../apoyo/capturas';

/** Arma en la página un PNG de verdad y lo entrega como pegado o soltado. */
async function entregarImagen(page: Page, como: 'paste' | 'drop'): Promise<void> {
  await page.evaluate(async modo => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 320;
    lienzo.height = 480;
    const ctx = lienzo.getContext('2d');
    if (!ctx) throw new Error('sin lienzo');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 320, 480);
    ctx.fillStyle = '#333';
    ctx.fillText('TIENDA CENTRO · TICKET', 20, 40);
    const blob = await new Promise<Blob>((ok, mal) => lienzo.toBlob(b => (b ? ok(b) : mal(new Error('png'))), 'image/png'));
    const datos = new DataTransfer();
    datos.items.add(new File([blob], 'ticket.png', { type: 'image/png' }));
    if (modo === 'paste') {
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: datos, bubbles: true, cancelable: true }));
    } else {
      const zona = document.querySelector('main') ?? document.body;
      zona.dispatchEvent(new DragEvent('dragover', { dataTransfer: datos, bubbles: true, cancelable: true }));
      zona.dispatchEvent(new DragEvent('drop', { dataTransfer: datos, bubbles: true, cancelable: true }));
    }
  }, como);
}

test.describe('Entrada única · escritorio', () => {
  test('EV-02 · pegar con Ctrl+V en cualquier parte del inicio carga la foto', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false);
    await expect(page.getByRole('button', { name: 'Tomar o subir una foto', exact: true })).toBeHidden();
    await expect(page.getByText('Arrastra tu foto aquí')).toBeVisible();

    await entregarImagen(page, 'paste');
    await expect(page.getByText('Foto leída')).toBeVisible();
    await expect(page.getByText(TICKET.resumen)).toBeVisible();
    expect(sim.entradas).toHaveLength(1);
  });

  test('EV-02 · arrastrar y soltar en la página también la carga', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    await expect(page.getByText('Arrastra tu foto aquí')).toBeVisible();
    await entregarImagen(page, 'drop');
    await expect(page.getByText('Foto leída')).toBeVisible();
    expect(sim.entradas).toHaveLength(1);
  });

  test('pegar texto en el relato no se confunde con una foto', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    // El campo aparece al tocar «Escribirlo» y queda con el cursor.
    await page.getByRole('button', { name: 'Escribirlo', exact: true }).click();
    const relato = page.getByRole('textbox', { name: 'Cuéntanos qué pasó' });
    await expect(relato).toBeFocused();
    // Sin foto, el relato no basta para empezar: la tarjeta pide el documento.
    await expect(page.getByText('Ahora sube la foto del ticket', { exact: false })).toHaveCount(0);
    await page.evaluate(() => {
      const datos = new DataTransfer();
      datos.setData('text/plain', 'Se rompió a la semana.');
      document.activeElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: datos, bubbles: true, cancelable: true }));
    });
    await expect(page.getByText('Foto leída')).toHaveCount(0);
    expect(sim.entradas).toHaveLength(0);
    await relato.fill('Compré una pantalla y a las dos semanas dejó de encender. Quiero que me la cambien.');
    await expect(page.getByRole('status').filter({ hasText: 'Ahora sube la foto del ticket' })).toBeVisible();
  });

  test('«Probar este caso»: ?ejemplo= carga la imagen y el relato del kit', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Vuelo', exact: true })).toHaveAttribute('href', '/app?ejemplo=vuelo');
    await page.goto('/app?ejemplo=compra');
    await expect.poll(() => sim.entradas.length, { timeout: 30_000 }).toBe(1);
    await expect(page.getByRole('textbox', { name: 'Cuéntanos qué pasó' })).toHaveValue(/pantalla Vista de 55 pulgadas/);
    await expect(page).toHaveURL(/\/app$/);
  });

  test('EV-22 · héroe centrado y zona de arrastre de al menos 420 px; con relato escrito, 3 toques hasta el equipo', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    const titulo = await page.getByRole('heading', { level: 1 }).boundingBox();
    const zona = await page.locator('[data-zona="arrastre"]').boundingBox();
    expect(zona?.width ?? 0).toBeGreaterThanOrEqual(420);
    // Héroe centrado: la tarjeta va bajo el titular, en el mismo eje, y la zona de foto cabe en la primera pantalla.
    expect((zona?.y ?? 0) > (titulo?.y ?? 0) + (titulo?.height ?? 0) - 1, 'la tarjeta va bajo el título').toBe(true);
    const eje = (caja: { x: number; width: number } | null) => (caja ? caja.x + caja.width / 2 : -1);
    expect(Math.abs(eje(zona) - eje(titulo)), 'la tarjeta y el título comparten eje').toBeLessThanOrEqual(2);
    expect((zona?.y ?? 0) + (zona?.height ?? 0), 'la zona de foto se ve sin hacer scroll').toBeLessThanOrEqual(900);
    await expect(page.getByText('Qué puedes traer').first()).toBeVisible();

    await entregarImagen(page, 'paste');
    await escribirRelato(page, 'Compré una pantalla y a las dos semanas dejó de encender.');
    await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
    await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 45_000 });
    expect(sim.inicios).toHaveLength(1);
  });

  for (const esquema of ['light', 'dark'] as const) {
    test(`a 1280 px en ${esquema}: axe sin infracciones serias y capturas`, async ({ page }) => {
      const nombre = esquema === 'light' ? 'claro' : 'oscuro';
      await page.emulateMedia({ colorScheme: esquema });
      await simularEntrada(page);
      await page.goto('/');
      await expect(page.getByText('Arrastra tu foto aquí')).toBeVisible();
      await sinInfraccionesSerias(page, `inicio (${esquema})`);
      await sinDesbordeHorizontal(page);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/inicio-1280-${nombre}.png`, fullPage: true });

      await entregarImagen(page, 'paste');
      await expect(page.getByText('Foto leída')).toBeVisible();
      await escribirRelato(page, 'Compré una pantalla y a las dos semanas dejó de encender.');
      await sinInfraccionesSerias(page, `foto leída (${esquema})`);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/foto-leida-1280-${nombre}.png`, fullPage: true });

      await page.getByRole('button', { name: 'No es eso' }).click();
      await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();
      await sinInfraccionesSerias(page, `pregunta (${esquema})`);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/pregunta-1280-${nombre}.png`, fullPage: true });
    });
  }
});
