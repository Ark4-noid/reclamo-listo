// Inicio con nota de voz, en 390 px y con USE_FAKES=1.
// Chromium entrega un micrófono simulado (un tono) y acepta el permiso sin preguntar:
// se graba de verdad con MediaRecorder y el audio viaja a la API. La transcripción es la del servicio falso.
import { expect, test, type Page } from '@playwright/test';
import { PERSONA, RUTA_TICKET, leer } from './apoyo/caso';

test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['microphone'],
});

const botonPrincipal = (page: Page) => page.getByRole('button', { name: 'Hacer mi reclamo' });
const botonVoz = (page: Page) => page.getByRole('button', { name: /Prefiero contarlo con una nota de voz/ });

async function grabarNota(page: Page, ms: number): Promise<void> {
  await expect(page.getByRole('timer')).toHaveText(/^Grabando… 0:0\d$/);
  await page.waitForTimeout(ms);
  await page.getByRole('button', { name: 'Detener' }).click();
  await expect(page.getByText(/^Nota de voz lista \(0:0[1-9]\)$/)).toBeVisible();
}

test.describe('Navegador · inicio con nota de voz', () => {
  test('grabar, descartar, grabar de nuevo y hacer el reclamo sin escribir nada', async ({ page }) => {
    await page.goto('/');
    await expect(botonPrincipal(page)).toBeVisible();

    // El cuadro de texto sigue visible: la nota de voz es una alternativa.
    await expect(page.getByPlaceholder(/Ejemplo: El 21 de noviembre/)).toBeVisible();
    await expect(botonVoz(page)).toBeVisible();

    // Foto, nombre y correo, sin relato escrito: todavía falta contar qué pasó.
    const selector = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /Tomar o elegir foto/ }).click();
    await (await selector).setFiles(RUTA_TICKET);
    await expect(page.getByRole('button', { name: 'Cambiar foto' })).toBeVisible();
    await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
    await page.getByLabel('Tu correo').fill(PERSONA.correo);
    await expect(botonPrincipal(page)).toBeDisabled();
    await expect(page.getByText(/^Te falta: /)).toBeVisible();

    // Grabar y detener.
    await botonVoz(page).click();
    await grabarNota(page, 2200);
    await expect(page.getByRole('button', { name: 'Escuchar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Grabar de nuevo' })).toBeVisible();
    await expect(botonPrincipal(page)).toBeEnabled();
    await expect(page.getByText('No pudimos usar el micrófono. Escríbenos qué pasó.')).toHaveCount(0);

    // El botón de borrar descarta la nota: vuelve a faltar el relato.
    await page.getByRole('button', { name: 'Borrar la nota de voz' }).click();
    await expect(page.getByText(/^Nota de voz lista/)).toHaveCount(0);
    await expect(botonPrincipal(page)).toBeDisabled();

    // Se graba otra vez y se envía solo con la nota.
    await botonVoz(page).click();
    await grabarNota(page, 1500);
    await expect(botonPrincipal(page)).toBeEnabled();

    // La API solo crea el caso con relato o con audio: un 201 sin relato escrito prueba que el audio llegó.
    const creacion = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/casos');
    await botonPrincipal(page).click();
    const respuesta = await creacion;
    expect(respuesta.status()).toBe(201);
    expect(respuesta.request().headers()['content-type']).toContain('multipart/form-data');
    const { id } = (await respuesta.json()) as { id: string };

    await page.waitForURL(new RegExp(`/caso/${id}$`));
    expect((await leer(page.request, id)).caso).toMatchObject({ relatoEscrito: null, tieneAudio: true });

    // El caso sigue el mismo camino que con el relato escrito. El audio no se guarda.
    await expect(page.getByRole('heading', { name: 'Tu equipo está trabajando' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tu reclamo está listo. Revísalo.' })).toBeVisible({ timeout: 60_000 });
    const listo = await leer(page.request, id);
    expect(listo.caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, relatoEscrito: null });
    expect(listo.caso.relato?.transcripcion).toBeTruthy();
  });
});
