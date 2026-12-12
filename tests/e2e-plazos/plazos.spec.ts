// Corte C7 · garantía y retracto de punta a punta, con PLAZOS encendida (playwright.plazos.config.ts).
// Recorridos: foto → «Solo guardar mis plazos» → tarjeta y avisos; y retracto → aprobar → enviado.
// Escenarios: EV-62 a EV-71 que tocan México, EV-118 a EV-122, R2 y R9 en la tarea de avisos.
import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CasoConEventos, type Caso } from '@/contracts';
import { carpetaCapturas } from '../apoyo/capturas';

const TICKET = 'demo/mx/ticket-coppel.png';
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
const CRON = 'secreto-de-prueba-c7-no-es-real-0000';
const CAPTURAS = carpetaCapturas('v2-c7');

test.describe.configure({ mode: 'serial' });

let casoId = '';

async function leerCaso(api: APIRequestContext, id: string): Promise<Caso> {
  const r = await api.get(`/api/casos/${id}`);
  expect(r.status(), await r.text()).toBe(200);
  return CasoConEventos.parse(await r.json()).caso;
}

async function esperarEstado(api: APIRequestContext, id: string, estados: Caso['estado'][]): Promise<Caso> {
  let caso: Caso | null = null;
  await expect.poll(async () => {
    caso = await leerCaso(api, id);
    return caso.estado;
  }, { timeout: 60_000, intervals: [500] }).toMatch(new RegExp(`^(${estados.join('|')})$`));
  return caso as unknown as Caso;
}

async function completar(api: APIRequestContext, id: string, respuestas: Record<string, unknown>) {
  const caso = await leerCaso(api, id);
  const r = await api.post(`/api/casos/${id}/datos`, { data: { respuestas, versionEsperada: caso.versionDatos } });
  expect(r.status(), await r.text()).toBe(200);
}

/** axe sin infracciones serias ni críticas. */
async function sinInfraccionesSerias(page: Page, donde: string) {
  // La vista entra con un fundido: se mide el estado final, no un cuadro a medio aparecer.
  // El parpadeo de los personajes no termina nunca: solo se esperan las animaciones que acaban.
  await page.waitForFunction(() => document.getAnimations().every(a =>
    a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
  const r = await new AxeBuilder({ page }).analyze();
  const graves = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} ${n.target.join(' ')}`));
  expect(graves, `axe en ${donde}`).toEqual([]);
}

/** Controles más chicos que 44 × 44 px dentro de <main>. */
async function controlesChicos(page: Page): Promise<string[]> {
  await expect(page.locator('main')).toHaveCount(1);
  return page.locator('main').evaluateAll(raices => raices.flatMap(raiz =>
    Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, select, summary'))
      .filter(el => el.offsetParent !== null && !el.classList.contains('sr-only'))
      .map(el => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`)));
}

test('foto → «Solo guardar mis plazos» → la tarjeta y los avisos (EV-66, EV-120)', async ({ page, request }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').first().setInputFiles(TICKET);
  const guardar = page.getByRole('button', { name: 'Solo guardar mis plazos' });
  await expect(guardar).toBeVisible({ timeout: 30_000 });
  await guardar.click();
  await page.waitForURL(/\/caso\/[A-Za-z0-9_-]+$/, { timeout: 30_000 });
  casoId = new URL(page.url()).pathname.split('/').pop() ?? '';

  // EV-66: termina en plazos_guardados, sin carta y sin pedir nombre.
  const caso = await esperarEstado(request, casoId, ['plazos_guardados']);
  expect(caso.carta).toBeNull();
  expect(caso.persona).toBeNull();
  expect(caso.plazos.find(p => p.id === 'reclamo_directo')).toMatchObject({ vence: '2027-01-23', certeza: 'confirmada' });
  // El ticket de demo no dice cómo se compró: la revocación queda pendiente de ese dato.
  expect(caso.plazos.find(p => p.id === 'retracto')?.estado).toBe('falta_dato');

  await page.goto(`/plazos/${casoId}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tus plazos para');
  const reclamo = page.locator('article[data-plazo="reclamo_directo"]');
  await expect(reclamo).toContainText('Hasta el 23 de enero de 2027');
  await expect(reclamo).toContainText('Fecha confirmada');
  // Marca 2.0: en celular el detalle del cálculo (base, artículo y fuente) va plegado bajo «Cómo lo calculamos».
  await reclamo.getByText('Cómo lo calculamos').click();
  await expect(reclamo.getByRole('link', { name: /Ver la ley/ })).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('article[data-plazo="retracto"]')).toContainText('Falta un dato');
  await expect(page.getByText(/perdiste|fuera de plazo/i)).toHaveCount(0);

  // Avisos: buzón de prueba.
  await page.getByLabel('¿Te avisamos antes de que venzan?').fill(PERSONA.correo);
  await page.getByRole('button', { name: 'Avísame' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'buzón de prueba' })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText('Modo demostración: los avisos llegan a un buzón de prueba.')).toBeVisible();
});

test('la vista de plazos: axe, 44 px y capturas a 375 y 1280 px, en claro y oscuro', async ({ page }) => {
  test.skip(!casoId, 'Depende del recorrido anterior');
  mkdirSync(CAPTURAS, { recursive: true });
  for (const esquema of ['light', 'dark'] as const) {
    for (const ancho of [375, 1280]) {
      await page.setViewportSize({ width: ancho, height: ancho === 375 ? 812 : 900 });
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto(`/plazos/${casoId}`);
      await expect(page.locator('article[data-plazo="reclamo_directo"]')).toBeVisible();
      await sinInfraccionesSerias(page, `/plazos ${ancho} ${esquema}`);
      expect(await controlesChicos(page), `44 px a ${ancho} ${esquema}`).toEqual([]);
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      await page.screenshot({ path: `${CAPTURAS}/plazos-${ancho}-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, fullPage: true });
    }
  }
});

test('retracto → aprobar → enviado, con la carta estándar del artículo 56 (EV-67, EV-70, EV-122)', async ({ page, request }) => {
  test.skip(!casoId, 'Depende del recorrido anterior');
  // «¿Lo compraste por internet o por teléfono?» → Sí. La entrega del ticket fue hace más de 5 días
  // hábiles: como es una estimación (sin feriados), «pudo terminar» y la acción sigue visible (R10).
  await completar(request, casoId, { canalCompra: 'a_distancia' });
  let caso = await esperarEstado(request, casoId, ['plazos_guardados']);
  await expect.poll(async () => (await leerCaso(request, casoId)).plazos.find(p => p.id === 'retracto')?.estado,
    { timeout: 30_000 }).toBe('pudo_terminar');

  await page.goto(`/plazos/${casoId}`);
  const retracto = page.locator('article[data-plazo="retracto"]');
  await expect(retracto).toContainText('Según nuestra estimación, este plazo pudo terminar el 30 de noviembre de 2026.');
  await expect(retracto.getByRole('link', { name: /Arrepentirme/ })).toBeVisible();
  // En /caso, el segundo paso tiene otro rótulo: no se toca dos veces un botón con el mismo nombre.
  await retracto.getByRole('link', { name: /Arrepentirme/ }).click();
  await expect(page).toHaveURL(new RegExp(`/caso/${casoId}$`));
  await expect(page.getByRole('button', { name: 'Preparar mi carta de revocación' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Arrepentirme' })).toHaveCount(0);

  // «Arrepentirme»: la misma corrida arma la carta estándar.
  await completar(request, casoId, { intencion: 'arrepentirse' });
  caso = await esperarEstado(request, casoId, ['listo_para_aprobar', 'error']);
  expect(caso.estado, JSON.stringify(caso.error)).toBe('listo_para_aprobar');
  expect(caso.carta).toMatchObject({ origen: 'plantilla', normasCitadas: ['mx-art56'] });
  expect(caso.carta?.bloqueLey).toContain('artículo 56 de la Ley Federal de Protección al Consumidor');
  expect(caso.carta?.bloqueLey).toMatch(/Fuente: https:\/\//);

  // La aprobación con PLAZOS encendida muestra «Tus plazos» compacto en la ranura del tipo, a 375 y 1280 px, en claro
  // y oscuro: 44 px (EV-24) y «Aprobar y enviar» a la vista sin desplazarse (EV-21).
  mkdirSync(CAPTURAS, { recursive: true });
  for (const esquema of ['light', 'dark'] as const) {
    for (const ancho of [375, 1280]) {
      await page.setViewportSize({ width: ancho, height: ancho === 375 ? 812 : 900 });
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto(`/caso/${casoId}`);
      await expect(page.getByRole('heading', { name: 'Tu carta está lista.' })).toBeVisible();
      const bloque = page.getByRole('region', { name: 'Tus plazos' });
      await expect(bloque).toBeVisible();
      await expect(bloque.locator('li:visible')).toHaveCount(1);
      await sinInfraccionesSerias(page, `aprobación ${ancho} ${esquema}`);
      expect(await controlesChicos(page), `44 px en la aprobación a ${ancho} ${esquema}`).toEqual([]);
      const aprobar = page.getByRole('button', { name: 'Aprobar y enviar' }).last();
      await expect(aprobar).toBeInViewport({ ratio: 1 });
      if (ancho === 1280) {
        const caja = await aprobar.boundingBox();
        expect(caja!.y + caja!.height, 'Aprobar y enviar dentro de 1280×900').toBeLessThanOrEqual(900);
      }
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      await page.screenshot({ path: `${CAPTURAS}/aprobacion-plazos-${ancho}-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, fullPage: true });
      // «Ver todos tus plazos» se abre con el teclado y sus enlaces de ley también miden 44 px.
      const ver = bloque.getByText('Ver todos tus plazos');
      await ver.focus();
      await page.keyboard.press('Enter');
      await expect(bloque.locator('details')).toHaveAttribute('open', '');
      await expect(bloque.getByRole('link', { name: /artículo 56/ })).toBeVisible();
      expect(await controlesChicos(page), `44 px con el desplegable abierto a ${ancho} ${esquema}`).toEqual([]);
    }
  }

  // Aprobación normal de la persona.
  const r = await request.post(`/api/casos/${casoId}/aprobar`, { data: { cartaVersion: caso.carta?.version, persona: PERSONA } });
  expect(r.status(), await r.text()).toBe(200);
  caso = await esperarEstado(request, casoId, ['enviado', 'toca_seguimiento']);
  expect(caso.envio?.para).toBe('tienda-demo@example.com');
});

test('tarea diaria de avisos: 401 sin la cabecera y sin reenvíos al repetirla (R2, EV-106)', async ({ request }) => {
  expect((await request.get('/api/cron/avisos')).status()).toBe(401);
  expect((await request.get('/api/cron/avisos', { headers: { authorization: 'Bearer otro' } })).status()).toBe(401);
  const primera = await request.get('/api/cron/avisos', { headers: { authorization: `Bearer ${CRON}` } });
  expect(primera.status()).toBe(200);
  const segunda = await request.get('/api/cron/avisos', { headers: { authorization: `Bearer ${CRON}` } });
  expect(await segunda.json()).toMatchObject({ enviados: 0 });
});

test('plazos que no existen: la página lo dice y ofrece empezar otro', async ({ page }) => {
  await page.goto('/plazos/no_existe_este_caso_000000');
  await expect(page.getByRole('heading', { name: 'Estos plazos ya vencieron' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Empezar uno nuevo' })).toBeVisible();
});
