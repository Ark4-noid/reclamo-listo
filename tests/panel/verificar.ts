/**
 * Abre el panel en Chromium con un `deska` simulado y respuestas grabadas del contrato
 * (`ResumenCaso`, 06-api-y-contratos.md), comprueba cada estado y guarda las capturas.
 *
 *   npx tsx tests/panel/verificar.ts
 *
 * No toca la red: el host de producción y el SDK de Deska se interceptan aquí.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page, type Route } from '@playwright/test';
import { CARPETA_PANEL } from './apoyo/cargar';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CAPTURAS = join(AQUI, '..', '..', 'deska-panel', 'capturas');
const ORIGEN = 'http://panel.prueba';
const API = 'https://reclamo-listo-omega.vercel.app/api/publico/casos/';

// Ids inventados con la forma de los reales.
const TELE = 'TELE00000000000000001';
const LICUADORA = 'LICU00000000000000002';
const AUDIFONOS = 'AUDI00000000000000003';
const VENCIDO = 'VENC00000000000000004';
const NUEVO = 'NUEV00000000000000005';

type Respuesta = { status: number; cuerpo: unknown } | 'caida' | 'lenta';

function resumen(id: string, estado: string, estadoTexto: string, producto: string | null, tienda: string | null) {
  return {
    status: 200,
    cuerpo: {
      id, estado, estadoTexto, pais: 'MX', tienda, producto,
      creadoEn: '2026-12-11T15:00:00.000Z', enviadoEn: null, seguimientoEl: null,
      url: `https://reclamo-listo-omega.vercel.app/caso/${id}`,
    },
  } satisfies Respuesta;
}

const NO_EXISTE: Respuesta = { status: 404, cuerpo: { error: { codigo: 'CASO_NO_EXISTE', mensaje: 'No encontramos este reclamo.' } } };

const TIPOS: Record<string, string> = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', json: 'application/json',
};

type Opciones = { guardado?: string[]; modo?: 'dark' | 'light'; api: Record<string, Respuesta>; fallaAlGuardar?: boolean };

async function abrir(pagina: Page, opciones: Opciones): Promise<{ pedidos: string[]; api: Record<string, Respuesta> }> {
  const pedidos: string[] = [];
  const api = { ...opciones.api };
  await pagina.unrouteAll();
  await pagina.route('**/*', async (ruta: Route) => {
    const url = ruta.request().url();
    if (url === `${ORIGEN}/__deska/sdk.js`) {
      return ruta.fulfill({ contentType: TIPOS.js, body: readFileSync(join(AQUI, 'apoyo', 'sdk-simulado.js')) });
    }
    if (url.startsWith(`${ORIGEN}/`)) {
      const nombre = url.slice(ORIGEN.length + 1) || 'index.html';
      return ruta.fulfill({ contentType: TIPOS[nombre.split('.').pop() ?? ''] ?? 'text/plain', body: readFileSync(join(CARPETA_PANEL, nombre)) });
    }
    if (url.startsWith(API)) {
      const id = url.slice(API.length);
      pedidos.push(id);
      const respuesta = api[id] ?? NO_EXISTE;
      if (respuesta === 'caida') return ruta.abort('internetdisconnected');
      if (respuesta === 'lenta') return; // queda pendiente: estado «cargando»
      return ruta.fulfill({
        status: respuesta.status,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(respuesta.cuerpo),
      });
    }
    throw new Error(`El panel pidió algo fuera de lo declarado: ${url}`);
  });
  await pagina.addInitScript((config) => {
    (window as unknown as { __SIMULADOR: unknown }).__SIMULADOR = config;
  }, { modo: opciones.modo ?? 'dark', guardado: { casos: opciones.guardado ?? [] }, fallaAlGuardar: opciones.fallaAlGuardar ?? false });
  await pagina.goto(`${ORIGEN}/index.html`);
  return { pedidos, api };
}

function comprobar(condicion: boolean, mensaje: string): void {
  if (!condicion) throw new Error(`✗ ${mensaje}`);
  console.log(`✓ ${mensaje}`);
}

async function captura(pagina: Page, nombre: string, ruta = join(CAPTURAS, `${nombre}.png`)): Promise<void> {
  await pagina.screenshot({ path: ruta, animations: 'disabled' });
}

async function main(): Promise<void> {
  mkdirSync(CAPTURAS, { recursive: true });
  mkdirSync(join(CARPETA_PANEL, 'screenshots'), { recursive: true });
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ viewport: { width: 360, height: 420 }, deviceScaleFactor: 2 });
  const pagina = await contexto.newPage();
  const errores: string[] = [];
  pagina.on('pageerror', (error) => errores.push(error.message));
  pagina.on('console', (mensaje) => {
    // Chromium anota en la consola cada respuesta 404 o caída simulada: eso no es un error del panel.
    if (mensaje.type() === 'error' && !mensaje.text().startsWith('Failed to load resource')) errores.push(mensaje.text());
  });

  const conCasos = {
    [TELE]: resumen(TELE, 'enviado', 'Enviado. Te recordamos revisar el 18 de diciembre', 'Pantalla 55"', 'Coppel'),
    [LICUADORA]: resumen(LICUADORA, 'toca_seguimiento', 'Toca revisar: ¿te respondieron?', 'Licuadora', 'Liverpool'),
    [AUDIFONOS]: resumen(AUDIFONOS, 'resuelto', 'Resuelto', 'Audífonos', 'Elektra'),
  };
  const tres = [TELE, LICUADORA, AUDIFONOS];

  // 1. Sin casos
  await abrir(pagina, { api: {} });
  await pagina.getByText('Pega aquí el enlace de tu reclamo').waitFor();
  comprobar(await pagina.locator('#lista').isHidden(), 'sin casos: muestra la invitación y ninguna fila');
  await captura(pagina, '1-sin-casos');

  // 2. Cargando
  await abrir(pagina, { guardado: tres, api: { [TELE]: 'lenta', [LICUADORA]: 'lenta', [AUDIFONOS]: 'lenta' } });
  await pagina.getByText('Consultando…').first().waitFor();
  comprobar((await pagina.locator('.fila').count()) === 3, 'cargando: una fila por caso guardado, en espera');
  await captura(pagina, '2-cargando');

  // 3. Con casos, en los dos temas
  for (const modo of ['dark', 'light'] as const) {
    const { pedidos } = await abrir(pagina, { guardado: tres, api: conCasos, modo });
    await pagina.getByText('Pantalla 55" — Coppel').waitFor();
    comprobar((await pagina.locator('.estado').allTextContents()).join('|') === 'Enviado. Te recordamos revisar el 18 de diciembre|Toca revisar: ¿te respondieron?|Resuelto', `con casos (${modo}): cada fila trae su estadoTexto`);
    comprobar((await pagina.locator('.punto').evaluateAll((puntos) => puntos.map((p) => p.className))).join('|') === 'punto curso|punto accion|punto ok', `con casos (${modo}): punto de color según el estado`);
    comprobar(pedidos.length === 3 && (await pagina.locator('#aviso').isHidden()), `con casos (${modo}): una consulta por caso y sin aviso`);
    await captura(pagina, modo === 'dark' ? '3-con-casos-oscuro' : '3-con-casos-claro');
    if (modo === 'dark') await captura(pagina, 'screenshot', join(CARPETA_PANEL, 'screenshots', '1.png'));
  }

  // Refresco a los 60 s mientras está visible, y pausa al ocultarse
  await pagina.clock.install();
  const refresco = await abrir(pagina, { guardado: [TELE], api: { [TELE]: conCasos[TELE] } });
  await pagina.getByText('Enviado. Te recordamos').waitFor();
  refresco.api[TELE] = resumen(TELE, 'toca_seguimiento', 'Toca revisar: ¿te respondieron?', 'Pantalla 55"', 'Coppel');
  await pagina.clock.runFor(59_000);
  comprobar(refresco.pedidos.length === 1, 'refresco: no consulta antes de los 60 s');
  await pagina.clock.runFor(2_000);
  await pagina.getByText('Toca revisar: ¿te respondieron?').waitFor();
  comprobar(refresco.pedidos.length === 2, 'refresco: a los 60 s vuelve a consultar y muestra el cambio a «Toca revisar»');
  await pagina.evaluate(() => (window as unknown as { __simulador: { verse(v: boolean): void } }).__simulador.verse(false));
  await pagina.clock.runFor(180_000);
  comprobar(refresco.pedidos.length === 2, 'refresco: oculto, no consulta');
  await pagina.evaluate(() => (window as unknown as { __simulador: { verse(v: boolean): void } }).__simulador.verse(true));
  await pagina.waitForTimeout(200);
  comprobar(refresco.pedidos.length === 3, 'refresco: al volver a verse, consulta de inmediato');

  // 4. Sin conexión (con datos previos y sin ellos)
  refresco.api[TELE] = 'caida';
  await pagina.clock.runFor(61_000);
  await pagina.getByText('No pudimos consultar. Reintentaremos.').waitFor();
  comprobar(await pagina.getByText('Toca revisar: ¿te respondieron?').isVisible(), 'sin conexión: avisa y conserva lo último que se supo');
  await abrir(pagina, { guardado: tres, api: { [TELE]: 'caida', [LICUADORA]: 'caida', [AUDIFONOS]: 'caida' } });
  await pagina.getByText('No pudimos consultar. Reintentaremos.').waitFor();
  comprobar((await pagina.getByText('Todavía no pudimos consultarlo.').count()) === 3, 'sin conexión desde el inicio: filas sin datos, ninguna se ofrece quitar');
  await captura(pagina, '4-sin-conexion');

  // 5. Caso que ya no existe
  const vencido = await abrir(pagina, { guardado: [TELE, VENCIDO], api: { [TELE]: conCasos[TELE], [VENCIDO]: NO_EXISTE } });
  await pagina.getByText('Este reclamo ya no existe').waitFor();
  await captura(pagina, '5-ya-no-existe');
  await pagina.getByRole('button', { name: 'Quitar: Este reclamo ya no existe' }).click();
  await pagina.getByText('Este reclamo ya no existe').waitFor({ state: 'detached' });
  const trasQuitar = await pagina.evaluate(() => (window as unknown as { __simulador: { guardado(): { casos: string[] } } }).__simulador.guardado().casos);
  comprobar(trasQuitar.join() === TELE && vencido.pedidos.length === 2, 'ya no existe: se ofrece quitarlo y sale de lo guardado');

  // Un 404 que no viene del contrato (ruta sin desplegar) no invita a quitar nada
  await abrir(pagina, { guardado: [TELE], api: { [TELE]: { status: 404, cuerpo: 'Not Found' } } });
  await pagina.getByText('No pudimos consultar. Reintentaremos.').waitFor();
  comprobar((await pagina.getByText('Este reclamo ya no existe').count()) === 0, '404 ajeno al contrato: se trata como falla de conexión');

  // 6. Agregar reclamo
  await abrir(pagina, { guardado: [TELE], api: { [TELE]: conCasos[TELE], [NUEVO]: resumen(NUEVO, 'listo_para_aprobar', 'Carta lista. Falta tu aprobación', 'Cafetera', 'Walmart') } });
  await pagina.getByText('Pantalla 55" — Coppel').waitFor();
  const campo = pagina.getByLabel('Agregar reclamo');
  await campo.fill('hola, esto no es un enlace');
  await campo.press('Enter');
  await pagina.getByText('Ese enlace no parece de un reclamo.').waitFor();
  await captura(pagina, '6-enlace-invalido');
  await campo.fill(`https://reclamo-listo-omega.vercel.app/caso/${TELE}`);
  await pagina.getByRole('button', { name: 'Agregar' }).click();
  await pagina.getByText('Ese reclamo ya está en tu lista.').waitFor();
  await campo.fill(`https://reclamo-listo-omega.vercel.app/caso/${VENCIDO}`);
  await campo.press('Enter');
  await pagina.getByText('No encontramos ese reclamo. Revisa el enlace.').waitFor();
  await campo.fill(`https://reclamo-listo-omega.vercel.app/caso/${NUEVO}`);
  await campo.press('Enter');
  await pagina.getByText('Reclamo agregado.').waitFor();
  const trasAgregar = await pagina.evaluate(() => (window as unknown as { __simulador: { guardado(): { casos: string[] } } }).__simulador.guardado().casos);
  comprobar(trasAgregar.join() === `${NUEVO},${TELE}` && (await campo.inputValue()) === '', 'agregar: valida el enlace, comprueba que existe, lo guarda y lo pinta primero');
  comprobar(await pagina.getByText('Cafetera — Walmart').isVisible(), 'agregar: la fila nueva aparece con su estado');
  await captura(pagina, '7-agregado');

  comprobar(errores.length === 0, `sin errores en la consola${errores.length ? `: ${errores.join(' · ')}` : ''}`);
  await navegador.close();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
