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

type Opciones = { guardado?: string[]; modo?: 'dark' | 'light'; api: Record<string, Respuesta>; fallaAlGuardar?: boolean; sinLightDark?: boolean };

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
      let cuerpo: string | Buffer = readFileSync(join(CARPETA_PANEL, nombre));
      // Motor sin light-dark() (Chromium < 123): la función pasa a ser desconocida, como allí.
      if (opciones.sinLightDark && nombre.endsWith('.css')) cuerpo = cuerpo.toString('utf8').replaceAll('light-dark(', 'sin-soporte(');
      return ruta.fulfill({ contentType: TIPOS[nombre.split('.').pop() ?? ''] ?? 'text/plain', body: cuerpo });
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

/** Contraste WCAG entre dos colores «rgb(r, g, b)». */
function contraste(a: string, b: string): number {
  const luz = (rgb: string): number => {
    const canales = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const [r = 0, g = 0, bl = 0] = canales;
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const la = luz(a);
  const lb = luz(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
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

  // 3b. Motor sin light-dark(): el botón y el punto en curso no pueden quedar sin color, y el
  // placeholder del campo tiene que leerse (AA, 4,5:1), en los dos temas.
  for (const modo of ['dark', 'light'] as const) {
    await abrir(pagina, { guardado: tres, api: conCasos, modo, sinLightDark: true });
    await pagina.getByText('Pantalla 55" — Coppel').waitFor();
    const boton = await pagina.locator('#boton').evaluate((b) => ({ fondo: getComputedStyle(b).backgroundColor, texto: getComputedStyle(b).color }));
    const punto = await pagina.locator('.punto.curso').first().evaluate((p) => getComputedStyle(p).backgroundColor);
    const borde = await pagina.locator('.punto.accion').first().evaluate((p) => getComputedStyle(p).boxShadow);
    const transparente = (c: string) => c === 'rgba(0, 0, 0, 0)' || c === 'transparent' || c === '';
    comprobar(!transparente(boton.fondo) && !transparente(punto), `sin light-dark() (${modo}): botón y punto en curso conservan color (${boton.fondo}, ${punto})`);
    comprobar(contraste(boton.fondo, boton.texto) >= 4.5, `sin light-dark() (${modo}): texto del botón legible (${contraste(boton.fondo, boton.texto).toFixed(2)}:1)`);
    comprobar(borde !== 'none' && borde !== '', `sin light-dark() (${modo}): el punto de acción conserva su borde`);
  }

  // 3. Con casos, en los dos temas
  for (const modo of ['dark', 'light'] as const) {
    const { pedidos } = await abrir(pagina, { guardado: tres, api: conCasos, modo });
    await pagina.getByText('Pantalla 55" — Coppel').waitFor();
    comprobar((await pagina.locator('.estado').allTextContents()).join('|') === 'Enviado. Te recordamos revisar el 18 de diciembre|Toca revisar: ¿te respondieron?|Resuelto', `con casos (${modo}): cada fila trae su estadoTexto`);
    comprobar((await pagina.locator('.punto').evaluateAll((puntos) => puntos.map((p) => p.className))).join('|') === 'punto curso|punto accion|punto ok', `con casos (${modo}): punto de color según el estado`);
    comprobar(pedidos.length === 3 && (await pagina.locator('#aviso').isHidden()), `con casos (${modo}): una consulta por caso y sin aviso`);
    // Marca 2.0: el botón va en tinta (claro #1B1A17, oscuro #F4EEE3) y el ícono de «enviado» en el
    // color de estado del libro (claro #2E5BC9, oscuro #8FB4FF), con el texto del botón legible
    // (contraste de 4,5:1 o más).
    const boton = await pagina.locator('#boton').evaluate((b) => ({ fondo: getComputedStyle(b).backgroundColor, texto: getComputedStyle(b).color }));
    const punto = await pagina.locator('.punto.curso').first().evaluate((p) => getComputedStyle(p).backgroundColor);
    const marca = { boton: boton.fondo, texto: boton.texto, punto };
    const campo = await pagina.locator('#enlace').evaluate((i) => ({ fondo: getComputedStyle(i).backgroundColor, placeholder: getComputedStyle(i, '::placeholder').color }));
    comprobar(contraste(campo.fondo, campo.placeholder) >= 4.5, `con casos (${modo}): placeholder legible (${contraste(campo.fondo, campo.placeholder).toFixed(2)}:1)`);
    const tinta = modo === 'light' ? 'rgb(27, 26, 23)' : 'rgb(244, 238, 227)';
    const enviado = modo === 'light' ? 'rgb(46, 91, 201)' : 'rgb(143, 180, 255)';
    comprobar(marca.boton === tinta && marca.punto === enviado, `con casos (${modo}): botón en tinta e ícono de «enviado» en su color de estado (${marca.boton}, ${marca.punto})`);
    comprobar(contraste(marca.boton, marca.texto) >= 4.5, `con casos (${modo}): texto del botón legible (${contraste(marca.boton, marca.texto).toFixed(2)}:1)`);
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

  // 8. Deska no puede guardar (almacenamiento lleno): nada queda a medias
  type Simulador = { guardado(): { casos: string[] }; fallarAlGuardar(falla: boolean): void; cambiarDesdeOtraCopia(clave: string, valor: unknown): void; verse(visible: boolean): void };
  const simulador = {
    guardado: () => pagina.evaluate(() => (window as unknown as { __simulador: Simulador }).__simulador.guardado().casos),
    fallarAlGuardar: (falla: boolean) => pagina.evaluate((valor) => (window as unknown as { __simulador: Simulador }).__simulador.fallarAlGuardar(valor), falla),
    cambiarDesdeOtraCopia: (valor: string[]) => pagina.evaluate((lista) => (window as unknown as { __simulador: Simulador }).__simulador.cambiarDesdeOtraCopia('casos', lista), valor),
    verse: (visible: boolean) => pagina.evaluate((valor) => (window as unknown as { __simulador: Simulador }).__simulador.verse(valor), visible),
  };
  const apiGuardar = { [TELE]: conCasos[TELE], [NUEVO]: resumen(NUEVO, 'enviado', 'Enviado. Te recordamos revisar el 18 de diciembre', 'Cafetera', 'Walmart') };
  const enlaceNuevo = `https://reclamo-listo-omega.vercel.app/caso/${NUEVO}`;
  await abrir(pagina, { guardado: [TELE], api: apiGuardar, fallaAlGuardar: true });
  await pagina.getByText('Pantalla 55" — Coppel').waitFor();
  const campoGuardar = pagina.getByLabel('Agregar reclamo');
  await campoGuardar.fill(enlaceNuevo);
  await campoGuardar.press('Enter');
  await pagina.getByText('No pudimos guardar tu lista. Intenta de nuevo.').waitFor();
  comprobar((await pagina.locator('.fila').count()) === 1 && (await campoGuardar.inputValue()) === enlaceNuevo && (await simulador.guardado()).join() === TELE, 'falla al guardar: no aparece ninguna fila fantasma y el enlace queda en el campo');
  await campoGuardar.press('Enter');
  await pagina.waitForTimeout(300);
  comprobar((await pagina.locator('#mensaje').textContent()) === 'No pudimos guardar tu lista. Intenta de nuevo.' && (await pagina.locator('.fila').count()) === 1, 'falla al guardar: el reintento vuelve a intentar guardar, no dice «ya está en tu lista»');
  await pagina.getByRole('button', { name: 'Quitar: Pantalla 55" — Coppel' }).click();
  await pagina.waitForTimeout(300);
  comprobar((await pagina.locator('.fila').count()) === 1 && (await simulador.guardado()).join() === TELE, 'falla al guardar: quitar tampoco cambia la lista si no se pudo guardar');
  const trasFalla = await simulador.guardado();
  await abrir(pagina, { guardado: trasFalla, api: apiGuardar });
  await pagina.getByText('Pantalla 55" — Coppel').waitFor();
  comprobar((await pagina.locator('.fila').count()) === 1, 'falla al guardar: tras recargar, la lista es la misma que se veía');
  await simulador.fallarAlGuardar(true);
  await pagina.getByLabel('Agregar reclamo').fill(enlaceNuevo);
  await pagina.getByLabel('Agregar reclamo').press('Enter');
  await pagina.getByText('No pudimos guardar tu lista. Intenta de nuevo.').waitFor();
  await simulador.fallarAlGuardar(false);
  await pagina.getByLabel('Agregar reclamo').press('Enter');
  await pagina.getByText('Reclamo agregado.').waitFor();
  const trasReintento = await simulador.guardado();
  await abrir(pagina, { guardado: trasReintento, api: apiGuardar });
  await pagina.getByText('Cafetera — Walmart').waitFor();
  comprobar(trasReintento.join() === `${NUEVO},${TELE}` && (await pagina.locator('.fila').count()) === 2, 'falla al guardar: cuando Deska vuelve a guardar, el reintento agrega el reclamo y sobrevive a la recarga');

  // 9. Otra copia del panel cambia la lista mientras esta está oculta
  const oculto = await abrir(pagina, { guardado: [TELE], api: conCasos });
  await pagina.getByText('Pantalla 55" — Coppel').waitFor();
  await simulador.verse(false);
  await simulador.cambiarDesdeOtraCopia([TELE, LICUADORA]);
  await pagina.getByText('Reclamo guardado').waitFor();
  await pagina.waitForTimeout(500);
  comprobar((await pagina.locator('.fila').count()) === 2 && oculto.pedidos.length === 1, 'oculto: un cambio de la lista repinta las filas sin consultar la red');
  await simulador.verse(true);
  await pagina.getByText('Licuadora — Liverpool').waitFor();
  comprobar(oculto.pedidos.length === 3, 'oculto: al volver a verse consulta los dos casos');

  comprobar(errores.length === 0, `sin errores en la consola${errores.length ? `: ${errores.join(' · ')}` : ''}`);
  await navegador.close();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
