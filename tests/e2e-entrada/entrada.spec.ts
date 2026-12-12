// Entrada única en celular (375 px, puntero grueso), con ENTRADA_UNICA=1, PLAZOS=1 y SUSCRIPCIONES=1.
// Escenarios de docs/spec/v2/01-flujo.md §6 (parte de interfaz) y 10-cambios-de-revision.md R18 y R19.
import { expect, test, type Page } from '@playwright/test';
import {
  BOTON_FOTO, PAISAJE, PERSONA, SUSCRIPCION, TICKET, botonVoz, capturar, contarToques, controlesChicos, escribirRelato, grabarYDetener, simularEntrada,
  sinDesbordeHorizontal, sinInfraccionesSerias, tomarFoto,
} from './apoyo';
import { carpetaCapturas } from '../apoyo/capturas';

const cuenta = (page: Page) => page.getByRole('status').filter({ hasText: /Empezamos en/ });
const leida = (page: Page) => page.getByText('Foto leída');

test.describe('Entrada única · celular', () => {
  test('EV-01 · una sola puerta: «Tomar o subir una foto»; no pide nombre, correo ni país', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);

    await expect(page.getByRole('heading', { level: 1, name: '¿Qué te pasó hoy?' })).toBeVisible();
    await expect(page.getByText('Sin cuenta, sin banco, sin contraseñas.')).toBeVisible();
    // Marca 2.0: un solo botón de foto, que abre el selector del sistema (cámara o galería); la voz y el texto, al lado.
    await expect(page.getByRole('button', { name: BOTON_FOTO, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subir una foto', exact: true })).toBeHidden();
    await expect(page.locator('input[data-entrada="galeria"]')).not.toHaveAttribute('capture', /.*/);
    await expect(page.locator('input[data-entrada="camara"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Escribirlo', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Cuéntanos qué pasó' })).toHaveCount(0);

    // Nada de datos personales al inicio, y el marco no se repite.
    await expect(page.getByLabel(/Tu nombre/)).toHaveCount(0);
    await expect(page.getByLabel(/Tu correo/)).toHaveCount(0);
    await expect(page.getByText('¿Dónde compraste?')).toHaveCount(0);
    await expect(page.getByText('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.')).toHaveCount(1);

    // El botón abre el selector del sistema: la foto se sube al elegirla.
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await expect(page.getByText('Ticket de Tienda Centro por $8,999.00')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Lo que leímos' })).toContainText('México');
    await expect(page.getByRole('list', { name: 'Lo que leímos' })).toContainText('21 de noviembre');
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué pasó con tu compra?' })).toBeVisible();
    expect(sim.entradas).toHaveLength(1);
    expect(sim.entradas[0]?.headers()['content-type']).toContain('multipart/form-data');
  });

  // Simulated iniciar checks the UI contract; the real-route R19 gate is in e2e-integracion.
  test('EV-05 y EV-14 · 6 toques con datos recordados (iniciar simulado)', async ({ page }) => {
    test.setTimeout(180_000); // primera compilación de /caso/:id en next dev
    const toques = await contarToques(page);
    const sim = await simularEntrada(page);
    await page.goto('/');
    await page.evaluate(p => localStorage.setItem('reclamo-listo:persona', JSON.stringify(p)), PERSONA);

    await tomarFoto(page); // 1 de la app; disparador y «Usar foto» son 2 del sistema
    const sistema = 2;
    await expect(leida(page)).toBeVisible();
    await grabarYDetener(page); // micrófono y «Detener»: 2

    // Al detener parte solo: «Empezamos en 3…» con «Deshacer», que recibe el foco.
    await expect(cuenta(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Deshacer' })).toBeFocused();
    await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 90_000 });
    expect(sim.inicios).toHaveLength(1);
    const cuerpo = sim.inicios[0]?.postDataBuffer()?.toString('latin1') ?? '';
    expect(cuerpo).toContain('name="audio"');

    // El caso sigue en la pantalla de siempre; la aprobación es un toque con los datos ya guardados.
    const aprobar = page.getByRole('button', { name: 'Aprobar y enviar' });
    await expect(aprobar).toBeVisible({ timeout: 60_000 });
    await aprobar.click();
    await expect(page.getByRole('heading', { name: /en camino/i }).first()).toBeVisible({ timeout: 30_000 });

    expect(await toques()).toBe(4);
    expect((await toques()) + sistema, 'R19: reclamo con voz y datos recordados').toBe(6);
  });

  test('R19 · primera visita, tramo de la entrada: 5 toques y no pide datos', async ({ page }) => {
    const toques = await contarToques(page);
    const sim = await simularEntrada(page);
    await page.goto('/');
    expect(await page.evaluate(() => localStorage.getItem('reclamo-listo:persona'))).toBeNull();

    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await grabarYDetener(page);
    await expect(cuenta(page)).toBeVisible();
    await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 45_000 });
    expect(sim.inicios).toHaveLength(1);
    // 3 de la app y 2 del sistema hasta que parte el equipo. Solo acredita este tramo: el resto
    // (enfocar «Tu nombre», «Siguiente» y «Aprobar y enviar») se mide en la prueba pendiente de arriba.
    expect((await toques()) + 2).toBe(5);
  });

  test('EV-06 · «Deshacer» dentro de los 3 s: no se inicia y la foto y la nota siguen', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await grabarYDetener(page);
    await expect(cuenta(page)).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(cuenta(page)).toHaveCount(0);

    await page.waitForTimeout(3500);
    expect(sim.inicios).toHaveLength(0);
    await expect(page).toHaveURL(/\/$/);
    await expect(leida(page)).toBeVisible();
    await expect(page.getByText(/^Nota de voz lista/)).toBeVisible();
    // Queda el botón para seguir cuando la persona quiera.
    await expect(page.getByRole('button', { name: 'Hacer mi reclamo' })).toBeEnabled();
  });

  test('«Deshacer» mientras se lee la foto: una suscripción que llega después no inicia', async ({ page }) => {
    const sim = await simularEntrada(page, { clasificacion: SUSCRIPCION, demora: 4000 });
    await page.goto('/');
    await tomarFoto(page);
    await grabarYDetener(page, 800);
    await expect(page.getByRole('status').filter({ hasText: 'Leyendo tu foto…' })).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).click();

    await expect(leida(page)).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(4000);
    await expect(cuenta(page)).toHaveCount(0);
    expect(sim.inicios).toHaveLength(0);
    await expect(page).toHaveURL(/\/$/);
    // Queda la acción explícita para seguir.
    await expect(page.getByRole('button', { name: 'Seguir' })).toBeEnabled();
  });

  test('EV-07 · con relato escrito no hay cuenta: nada parte hasta «Hacer mi reclamo»', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    await escribirRelato(page, 'Compré una pantalla y a las dos semanas dejó de encender. Quiero que me la cambien.');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();

    await page.waitForTimeout(3500);
    await expect(cuenta(page)).toHaveCount(0);
    expect(sim.inicios).toHaveLength(0);

    await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
    await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 45_000 });
    expect(sim.inicios).toHaveLength(1);
    expect(sim.inicios[0]?.postDataBuffer()?.toString('utf8')).toContain('dejó de encender');
  });

  test('sin relato no se puede hacer el reclamo y dice qué falta', async ({ page }) => {
    await simularEntrada(page);
    await page.goto('/');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hacer mi reclamo' })).toBeDisabled();
    await expect(page.getByText('Te falta: contarnos qué pasó.')).toBeVisible();
  });

  test('EV-130 · la nota termina antes de una clasificación con confianza 0,5: no hay cuenta y aparece la pregunta', async ({ page }) => {
    const sim = await simularEntrada(page, { clasificacion: { ...TICKET, confianza: 0.5 }, demora: 4000 });
    await page.goto('/');
    await tomarFoto(page);
    await grabarYDetener(page, 800);
    // Mientras tanto la barra dice que lee la foto, sin cuenta.
    await expect(page.getByRole('status').filter({ hasText: 'Leyendo tu foto…' })).toBeVisible();
    await expect(cuenta(page)).toHaveCount(0);

    await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible({ timeout: 45_000 });
    await expect(cuenta(page)).toHaveCount(0);
    await page.waitForTimeout(3500);
    expect(sim.inicios).toHaveLength(0);
  });

  test('EV-131 · «No es eso» durante la cuenta la cancela y nada se inicia', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await grabarYDetener(page);
    await expect(cuenta(page)).toBeVisible();
    await page.getByRole('button', { name: 'No es eso' }).click();

    await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();
    await page.waitForTimeout(3500);
    expect(sim.inicios).toHaveLength(0);

    // Elegir «Un ticket o boleta» confirma el tipo y, con la nota lista, vuelve a contar.
    await page.getByRole('button', { name: /Un ticket o boleta/ }).click();
    await expect(page.getByText(/^Nota de voz lista/)).toBeVisible();
    await expect(cuenta(page)).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).click();
    expect(sim.inicios).toHaveLength(0);
  });

  test('EV-08 y EV-132 · una foto que no es documento pregunta; sin caminos apagados', async ({ page }) => {
    const sim = await simularEntrada(page, { clasificacion: PAISAJE });
    await page.goto('/');
    await tomarFoto(page);
    await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();

    await expect(page.getByRole('button', { name: /Un ticket o boleta/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Una suscripción/ })).toBeVisible(); // SUSCRIPCIONES=1
    await expect(page.getByRole('button', { name: /Un pase de abordar/ })).toHaveCount(0); // VUELOS apagada
    await expect(page.getByRole('button', { name: /Un estado de cuenta/ })).toHaveCount(0); // COBROS apagada
    await expect(page.getByRole('button', { name: 'Subir otra foto' })).toBeVisible();

    // Ninguna: documento no reconocido, con su salida.
    await page.getByRole('button', { name: /Ninguna de estas/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'No reconocemos este documento' })).toBeVisible();
    await page.getByRole('button', { name: 'Subir otra foto' }).click();
    await expect(page.getByRole('button', { name: BOTON_FOTO, exact: true })).toBeVisible();
    expect(sim.inicios).toHaveLength(0);
  });

  test('EV-133 · un documento chileno: país no habilitado y nada se inicia', async ({ page }) => {
    const sim = await simularEntrada(page, { clasificacion: { ...TICKET, pais: 'CL', senales: ['Moneda CLP'] } });
    await page.goto('/');
    await tomarFoto(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Por ahora atendemos compras hechas en México' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compré en México' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subir otra foto' })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(sim.inicios).toHaveLength(0);
  });

  test('país por zona horaria: no se le atribuye a la foto ni a una compra', async ({ page }) => {
    await simularEntrada(page, { clasificacion: { ...TICKET, pais: 'CL', paisOrigen: 'zona_horaria', senales: [] } });
    await page.goto('/');
    await tomarFoto(page);
    await expect(page.getByText('Parece que estás en Chile. ¿Dónde fue?', { exact: false })).toBeVisible();
    await expect(page.getByText(/Tu foto parece de una compra/)).toHaveCount(0);
  });

  test('«Compré en México» envía el país corregido al iniciar', async ({ page }) => {
    const sim = await simularEntrada(page, {
      clasificacion: { ...TICKET, pais: 'CL', senales: ['Moneda CLP'] },
      iniciar: { status: 201, body: { tipo: 'reclamo', id: 'caso_pais_mx', url: '/caso/caso_pais_mx' } },
    });
    await page.goto('/');
    await tomarFoto(page);
    await page.getByRole('button', { name: 'Compré en México' }).click();
    await expect(page.getByRole('list', { name: 'Lo que leímos' })).toContainText('México');
    await escribirRelato(page, 'Compré una pantalla y a las dos semanas dejó de encender.');
    await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
    await page.waitForURL(/\/caso\/caso_pais_mx$/, { timeout: 45_000 });
    expect(sim.inicios).toHaveLength(1);
    const cuerpo = sim.inicios[0]?.postDataBuffer()?.toString('utf8') ?? '';
    expect(cuerpo).toMatch(/name="pais"\r\n\r\nMX/);
  });

  test('EV-04 · una suscripción parte sola después de la foto, sin relato', async ({ page }) => {
    const toques = await contarToques(page);
    const sim = await simularEntrada(page, { clasificacion: SUSCRIPCION });
    await page.goto('/');
    await tomarFoto(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Te avisamos antes de que te cobren' })).toBeVisible();
    await expect(cuenta(page)).toBeVisible();
    await expect(botonVoz(page)).toHaveCount(0);
    await page.waitForURL(/\/suscripcion\/sus_demo$/, { timeout: 45_000 });
    expect(sim.inicios).toHaveLength(1);
    // Foto: 1 de la app y 2 del sistema. Ningún toque después de la foto.
    expect(await toques()).toBe(1);
  });

  test('«Solo guardar mis plazos» con PLAZOS: inicia en modo plazos sin pedir relato', async ({ page }) => {
    const sim = await simularEntrada(page, { iniciar: { status: 201, body: { tipo: 'plazos', id: 'plz_demo', url: '/caso/plz_demo' } } });
    await page.goto('/');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await page.getByRole('button', { name: 'Solo guardar mis plazos' }).click();
    await page.waitForURL(/\/caso\/plz_demo$/, { timeout: 45_000 });
    const cuerpo = sim.inicios[0]?.postDataBuffer()?.toString('utf8') ?? '';
    expect(cuerpo).toMatch(/name="modo"\r\n\r\nplazos/);
  });

  test('foto vencida al iniciar: lo dice y pide la foto otra vez', async ({ page }) => {
    await simularEntrada(page, {
      iniciar: { status: 410, body: { error: { codigo: 'ENTRADA_VENCIDA', mensaje: 'Tu foto ya no está. Súbela otra vez.' } } },
    });
    await page.goto('/');
    await escribirRelato(page, 'Compré una pantalla y a las dos semanas dejó de encender.');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
    await expect(page.locator('main').getByRole('alert')).toHaveText('Tu foto ya no está. Súbela otra vez.');
    await expect(page.getByRole('button', { name: BOTON_FOTO, exact: true })).toBeVisible();
    // El relato escrito se conserva.
    await expect(page.getByRole('textbox', { name: 'Cuéntanos qué pasó' })).toHaveValue(/dejó de encender/);
  });

  test('un archivo HEIC recibe el mensaje de formato', async ({ page }) => {
    const sim = await simularEntrada(page);
    await page.goto('/');
    const selector = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: BOTON_FOTO, exact: true }).click();
    await (await selector).setFiles({ name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: Buffer.from('heic') });
    await expect(page.locator('main').getByRole('alert')).toHaveText('Ese formato no lo podemos leer. Toma una captura de pantalla de la foto.');
    expect(sim.entradas).toHaveLength(0);
  });

  test('prefers-reduced-motion: la barra no se anima y muestra el número', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await simularEntrada(page);
    await page.goto('/');
    await tomarFoto(page);
    await expect(leida(page)).toBeVisible();
    await grabarYDetener(page);
    await expect(cuenta(page)).toContainText(/Empezamos en [123]…/);
    const barra = page.locator('[data-barra-deshacer="cuenta"] i');
    await expect(barra).toBeHidden();
    await page.getByRole('button', { name: 'Deshacer' }).click();
  });

  for (const esquema of ['light', 'dark'] as const) {
    test(`a 375 px en ${esquema}: axe sin infracciones serias, toques de 44 px y sin desborde`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await simularEntrada(page, { clasificacion: PAISAJE });
      await page.goto('/');
      await expect(page.getByRole('button', { name: BOTON_FOTO, exact: true })).toBeVisible();
      await sinInfraccionesSerias(page, `inicio (${esquema})`);
      expect(await controlesChicos(page)).toEqual([]);
      await sinDesbordeHorizontal(page);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/inicio-375-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, fullPage: true });

      await tomarFoto(page);
      await expect(page.getByRole('heading', { level: 1, name: '¿Qué es esta foto?' })).toBeVisible();
      await sinInfraccionesSerias(page, `pregunta (${esquema})`);
      expect(await controlesChicos(page)).toEqual([]);
      await sinDesbordeHorizontal(page);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/pregunta-375-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, fullPage: true });

      // Ticket elegido a mano, nota grabada: «Parte solo» con la barra fija abajo.
      await page.getByRole('button', { name: /Un ticket o boleta/ }).click();
      await grabarYDetener(page);
      await expect(cuenta(page)).toBeVisible();
      await sinInfraccionesSerias(page, `parte solo (${esquema})`);
      expect(await controlesChicos(page)).toEqual([]);
      await sinDesbordeHorizontal(page);
      await capturar(page, { path: `${carpetaCapturas('v2-c2b')}/parte-solo-375-${esquema === 'light' ? 'claro' : 'oscuro'}.png` });
      await page.getByRole('button', { name: 'Deshacer' }).click();
    });
  }
});
