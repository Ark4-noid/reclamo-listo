// Apoyo de las pruebas de la entrada única (corte C2b).
// Las rutas /api/entradas son del corte C2a: aquí se simulan con page.route siguiendo los contratos de C0
// (CrearEntradaRespuesta e IniciarEntradaRespuesta). «iniciar» crea un caso real con la API actual
// (POST /api/casos, servicios falsos) para que el recorrido llegue a la aprobación de verdad.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, type Request } from '@playwright/test';
import { CrearEntradaRespuesta, IniciarEntradaRespuesta, type Clasificacion } from '@/contracts';

export const RUTA_TICKET = 'demo/mx/ticket-coppel.png';
export const RELATO = readFileSync('demo/mx/relato.txt', 'utf8').trim();
export const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

export const TICKET: Clasificacion = {
  tipo: 'boleta',
  confianza: 0.98,
  pais: 'MX',
  paisOrigen: 'documento',
  senales: ['Moneda MXN', '21 de noviembre'],
  resumen: 'Ticket de Tienda Centro por $8,999.00',
};

export const SUSCRIPCION: Clasificacion = {
  ...TICKET,
  tipo: 'suscripcion',
  senales: ['Dice "prueba gratis"'],
  resumen: 'Suscripción de Cine Demo',
};

export const PAISAJE: Clasificacion = {
  tipo: 'otro',
  confianza: 0.1,
  pais: null,
  paisOrigen: 'supuesto',
  senales: [],
  resumen: 'No pudimos reconocer el documento',
};

type Opciones = {
  clasificacion?: Clasificacion;
  /** Demora de la clasificación, en ms. */
  demora?: number;
  /** Respuesta forzada de «iniciar» (código HTTP y cuerpo). */
  iniciar?: { status: number; body: unknown };
};

export type Simulacion = { entradas: Request[]; inicios: Request[] };

/** Simula C2a: POST /api/entradas y POST /api/entradas/:id/iniciar. */
export async function simularEntrada(page: Page, o: Opciones = {}): Promise<Simulacion> {
  const sim: Simulacion = { entradas: [], inicios: [] };
  const clasificacion = o.clasificacion ?? TICKET;

  await page.route('**/api/entradas', async route => {
    sim.entradas.push(route.request());
    if (o.demora) await new Promise(r => setTimeout(r, o.demora));
    const cuerpo = CrearEntradaRespuesta.parse({ id: `ent_${sim.entradas.length}_demo0000000000000`, clasificacion });
    await route.fulfill({ status: 201, json: cuerpo });
  });

  await page.route('**/api/entradas/*/iniciar', async route => {
    sim.inicios.push(route.request());
    if (o.iniciar) {
      await route.fulfill({ status: o.iniciar.status, json: o.iniciar.body });
      return;
    }
    if (clasificacion.tipo === 'suscripcion') {
      await route.fulfill({ status: 201, json: IniciarEntradaRespuesta.parse({ tipo: 'suscripcion', id: 'sus_demo', url: '/suscripcion/sus_demo' }) });
      return;
    }
    const creado = await page.request.post('/api/casos', {
      multipart: {
        ...PERSONA,
        pais: 'MX',
        relato: RELATO,
        boleta: { name: 'ticket.png', mimeType: 'image/png', buffer: readFileSync(RUTA_TICKET) },
      },
    });
    expect(creado.status(), await creado.text()).toBe(201);
    const { id } = (await creado.json()) as { id: string };
    await route.fulfill({ status: 201, json: IniciarEntradaRespuesta.parse({ tipo: 'reclamo', id, url: `/caso/${id}` }) });
  });

  return sim;
}

/**
 * Cuenta los toques en controles de la app (pointerdown con el botón principal), también después
 * de navegar. Los del sistema (disparador y «Usar foto») los suma la prueba aparte.
 */
export async function contarToques(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const clave = 'prueba:toques';
    document.addEventListener(
      'pointerdown',
      e => {
        const control = (e.target as Element | null)?.closest('button, a[href], input, textarea, select, label, summary');
        if (control) sessionStorage.setItem(clave, String(Number(sessionStorage.getItem(clave) ?? 0) + 1));
      },
      { capture: true },
    );
    // «Siguiente» del teclado del celular: Enter o Tab dentro de un campo también es un toque (R19).
    document.addEventListener(
      'keydown',
      e => {
        const campo = (e.target as Element | null)?.closest('input, textarea');
        if (campo && (e.key === 'Enter' || e.key === 'Tab')) {
          sessionStorage.setItem(clave, String(Number(sessionStorage.getItem(clave) ?? 0) + 1));
        }
      },
      { capture: true },
    );
  });
  return () => page.evaluate(() => Number(sessionStorage.getItem('prueba:toques') ?? 0));
}

/** Marca 2.0: un solo botón de foto. «Tomar o subir una foto» en celular y «Subir una foto» en escritorio. */
export const BOTON_FOTO = 'Tomar o subir una foto';
export const BOTON_FOTO_ESCRITORIO = 'Subir una foto';

/** El botón de la foto abre el selector del sistema: en la prueba, recibe el ticket. */
export async function tomarFoto(page: Page, boton = BOTON_FOTO): Promise<void> {
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: boton, exact: true }).click();
  await (await selector).setFiles(RUTA_TICKET);
}

export const botonVoz = (page: Page) => page.getByRole('button', { name: 'Hablarlo', exact: true });

/** En el primer paso el campo de texto aparece al tocar «Escribirlo»; con la foto leída ya está a la vista. */
export async function escribirRelato(page: Page, texto: string): Promise<void> {
  const campo = page.getByRole('textbox', { name: 'Cuéntanos qué pasó' });
  if (!(await campo.isVisible())) await page.getByRole('button', { name: 'Escribirlo', exact: true }).click();
  await campo.fill(texto);
}

/** Graba una nota corta con el micrófono simulado de Chromium y toca «Detener». */
export async function grabarYDetener(page: Page, ms = 1300): Promise<void> {
  await botonVoz(page).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.waitForTimeout(ms);
  await page.getByRole('button', { name: 'Detener' }).click();
}

export async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, 'sin scroll horizontal').toBeLessThanOrEqual(clientWidth);
}

/** Infracciones serias o críticas de axe (WCAG 2.1 AA). */
export async function sinInfraccionesSerias(page: Page, donde: string): Promise<void> {
  // Se mide el estado final: un fundido de entrada o la transición de color al cambiar de tema dejan, por unos
  // cuadros, un contraste menor que el real. Solo se esperan las animaciones cortas: ni el parpadeo de los
  // personajes (no termina nunca) ni una cuenta regresiva (dura segundos y la pantalla cambia al terminar).
  // La entrada del héroe de la landing la mueve GSAP y no sale en getAnimations(): avisa con data-rl-mov="listo".
  await page.waitForFunction(() => document.documentElement.getAttribute('data-rl-mov') !== '' && document.getAnimations().every(a => {
    const fin = Number(a.effect?.getComputedTiming().endTime ?? 0);
    return a.playState !== 'running' || !Number.isFinite(fin) || fin > 1500;
  }));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serias = r.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} · ${n.target.join(' ')}: ${n.failureSummary ?? ''}`));
  expect(serias, `axe en ${donde}`).toEqual([]);
}

/** Controles visibles de la página (sin encabezado ni pie) más chicos que 44 × 44 px. */
export async function controlesChicos(page: Page): Promise<string[]> {
  return page.locator('main').evaluateAll(raices =>
    raices.flatMap(raiz =>
      Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, summary'))
        .filter(el => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
        .filter(el => el.getAttribute('type') !== 'file' && !el.classList.contains('sr-only'))
        .map(el => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
        .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`),
    ),
  );
}

/** Captura para el PR, sin el indicador de desarrollo de Next. */
export async function capturar(page: Page, opciones: { path: string; fullPage?: boolean }): Promise<void> {
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.screenshot(opciones);
}
