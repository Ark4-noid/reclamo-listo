/**
 * Abre el panel «Plazos del consumidor» en Chromium con un `deska` simulado, hace de agente
 * (llama las dos acciones), usa el formulario, comprueba que nada sale a la red y guarda las
 * capturas en los temas oscuro y claro.
 *
 *   npx tsx tests/panel-plazos/verificar.ts
 *
 * El simulador reutiliza tests/panel/apoyo/sdk-simulado.js y le agrega `deska.agent`.
 * No vive dentro de la carpeta del panel: en Deska, /__deska/sdk.js lo sirve la aplicación.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { CARPETA_PLAZOS } from './apoyo/cargar';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CAPTURAS = join(AQUI, '..', '..', 'deska-panel', 'capturas');
const ORIGEN = 'http://panel.prueba';
const AHORA = new Date('2026-12-11T15:00:00Z');

const TIPOS: Record<string, string> = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', json: 'application/json',
};

// Agrega al simulador de «Mis reclamos» lo que usa un panel con acciones para agentes.
const EXTENSION_AGENTE = `
(() => {
  const oyentes = [];
  const respuestas = new Map();
  const on = window.deska.on;
  window.deska.on = (nombre, fn) => {
    if (nombre === 'agent.action') oyentes.push(fn);
    return on(nombre, fn);
  };
  window.deska.agent = {
    async respond(callId, resultado) {
      const fn = respuestas.get(callId);
      if (!fn) throw Object.assign(new Error('invalid_args'), { code: 'invalid_args' });
      respuestas.delete(callId);
      fn(resultado);
      return true;
    },
  };
  let n = 0;
  window.__simulador.llamarAgente = (action, input) => new Promise((resolver) => {
    const callId = 'llamada-' + (++n);
    respuestas.set(callId, resolver);
    for (const fn of oyentes) fn({ callId, action, input });
  });
})();
`;

function comprobar(condicion: unknown, mensaje: string): void {
  if (!condicion) throw new Error(`Falló: ${mensaje}`);
  console.log(`  ✓ ${mensaje}`);
}

async function abrir(pagina: Page, modo: 'dark' | 'light'): Promise<string[]> {
  const fuera: string[] = [];
  await pagina.clock.setFixedTime(AHORA);
  await pagina.route('**/*', async (ruta) => {
    const url = ruta.request().url();
    if (url === `${ORIGEN}/__deska/sdk.js`) {
      const sdk = readFileSync(join(AQUI, '..', 'panel', 'apoyo', 'sdk-simulado.js'), 'utf8');
      return ruta.fulfill({ contentType: TIPOS.js, body: sdk + EXTENSION_AGENTE });
    }
    if (url.startsWith(`${ORIGEN}/`)) {
      const nombre = url.slice(ORIGEN.length + 1) || 'index.html';
      return ruta.fulfill({ contentType: TIPOS[nombre.split('.').pop() ?? ''] ?? 'text/plain', body: readFileSync(join(CARPETA_PLAZOS, nombre)) });
    }
    fuera.push(url);
    return ruta.abort();
  });
  await pagina.addInitScript((config) => {
    (window as unknown as { __SIMULADOR: unknown }).__SIMULADOR = config;
  }, { modo, guardado: {} });
  await pagina.goto(`${ORIGEN}/index.html`);
  await pagina.waitForSelector('#sin-consultas:not([hidden])');
  return fuera;
}

type Simulador = { llamarAgente(action: string, input: unknown): Promise<Record<string, unknown>> };
const llamar = (pagina: Page, action: string, input: unknown) =>
  pagina.evaluate(([a, i]) => (window as unknown as { __simulador: Simulador }).__simulador.llamarAgente(a as string, i), [action, input] as const);

async function recorrido(pagina: Page, modo: 'dark' | 'light'): Promise<void> {
  console.log(`Tema ${modo === 'dark' ? 'oscuro' : 'claro'}`);
  const fuera = await abrir(pagina, modo);

  const plazos = await llamar(pagina, 'calcular_plazos', { pais: 'MX', fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', tipo: 'producto', enLinea: true });
  comprobar(plazos.fechasCalculadas === true && Array.isArray(plazos.plazos), 'el agente recibe los plazos de calcular_plazos');
  const borrador = await llamar(pagina, 'armar_borrador_reclamo', {
    pais: 'MX', tienda: 'Tienda Centro', producto: 'Licuadora Demo', fechaCompra: '2026-12-08', problema: 'No enciende.', peticion: 'cambio', enLinea: true,
  });
  comprobar(typeof borrador.borrador === 'string' && String(borrador.enlace).startsWith('https://'), 'el agente recibe el borrador con el enlace a la app');
  await llamar(pagina, 'calcular_plazos', { pais: 'CL', fechaCompra: '2026-12-09', tipo: 'producto', enLinea: true });

  await pagina.waitForFunction(() => document.querySelectorAll('#lista-consultas li').length === 3);
  comprobar(true, 'la lista muestra las tres consultas de los agentes');
  const guardado = await pagina.evaluate(() => JSON.stringify((window as unknown as { __simulador: { guardado(): unknown } }).__simulador.guardado()));
  comprobar(!/Tienda Centro|Licuadora|No enciende/.test(guardado), 'lo guardado no lleva tienda, producto ni relato');

  await pagina.fill('#fechaCompra', '2026-12-08');
  await pagina.fill('#fechaEntrega', '2026-12-11');
  await pagina.check('#enLinea');
  await pagina.fill('#garantiaMeses', '12');
  await pagina.click('#calcular');
  await pagina.waitForSelector('.tarjeta');
  const tarjetas = await pagina.locator('.tarjeta h3').allTextContents();
  comprobar(tarjetas.join('|') === 'Arrepentirte de la compra|Reclamar si falla|Garantía del producto', 'el formulario muestra los tres plazos');
  comprobar((await pagina.locator('.tarjeta .fecha').first().textContent()) === 'Hasta el 18 de diciembre de 2026 (estimación)', 'el retracto vence el viernes 18 de diciembre');
  comprobar(fuera.length === 0, 'nada sale a la red');

  await pagina.evaluate(() => document.querySelector('main')?.scrollTo(0, 0));
}

const navegador = await chromium.launch();
try {
  mkdirSync(join(CARPETA_PLAZOS, 'screenshots'), { recursive: true });
  mkdirSync(CAPTURAS, { recursive: true });
  for (const [modo, archivo] of [['dark', '1.png'], ['light', '2.png']] as const) {
    const pagina = await navegador.newPage({ viewport: { width: 380, height: 560 }, deviceScaleFactor: 2 });
    await recorrido(pagina, modo);
    await pagina.screenshot({ path: join(CARPETA_PLAZOS, 'screenshots', archivo) });
    await pagina.screenshot({ path: join(CAPTURAS, `plazos-${modo === 'dark' ? 'oscuro' : 'claro'}.png`), fullPage: true });
    await pagina.close();
  }
  console.log('Capturas listas.');
} finally {
  await navegador.close();
}
