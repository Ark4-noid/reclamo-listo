/**
 * Abre el panel en Chromium con un `deska` simulado, pero contra la ruta REAL de producción.
 * El origen de la página es opaco (`Origin: null`), como en Deska.
 *
 *   CASO_ID=<id de un caso de demo> npx tsx tests/panel/real.ts
 *
 * El id llega por variable de entorno: no se escribe en ningún archivo del repositorio.
 * Con ESPERAR_PUNTO=<neutro|accion|curso|ok|error> espera (hasta 3 min) a que la fila cambie a ese punto.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Route } from '@playwright/test';
import { CARPETA_PANEL } from './apoyo/cargar';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ORIGEN = 'http://panel.prueba';
const HOST = 'https://reclamo-listo-omega.vercel.app';
const TIPOS: Record<string, string> = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' };
const INEXISTENTE = 'xxxxxxxxxxxxxxxxxxxxx';

function comprobar(condicion: boolean, mensaje: string): void {
  if (!condicion) throw new Error(`✗ ${mensaje}`);
  console.log(`✓ ${mensaje}`);
}

async function main(): Promise<void> {
  const id = process.env.CASO_ID ?? '';
  if (!/^[A-Za-z0-9_-]{21}$/.test(id)) throw new Error('Falta CASO_ID (el id de un caso de demo, 21 caracteres).');

  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 360, height: 420 } });
  const errores: string[] = [];
  const origenes = new Set<string | undefined>();
  pagina.on('pageerror', (error) => errores.push(error.message));
  pagina.on('console', (mensaje) => {
    if (mensaje.type() === 'error' && !mensaje.text().startsWith('Failed to load resource')) errores.push(mensaje.text());
  });
  pagina.on('request', (pedido) => {
    if (pedido.url().startsWith(HOST)) origenes.add(pedido.headers().origin);
  });

  await pagina.route(`${ORIGEN}/**`, (ruta: Route) => {
    const nombre = ruta.request().url().slice(ORIGEN.length + 1);
    if (nombre === '__deska/sdk.js') return ruta.fulfill({ contentType: TIPOS.js, body: readFileSync(join(AQUI, 'apoyo', 'sdk-simulado.js')) });
    // `sandbox` sin allow-same-origin deja el origen opaco, igual que el marco de Deska.
    const cabeceras: Record<string, string> = nombre === 'index.html' ? { 'content-security-policy': 'sandbox allow-scripts allow-forms' } : { 'access-control-allow-origin': '*' };
    return ruta.fulfill({ contentType: TIPOS[nombre.split('.').pop() ?? ''] ?? 'text/plain', headers: cabeceras, body: readFileSync(join(CARPETA_PANEL, nombre)) });
  });
  await pagina.goto(`${ORIGEN}/index.html`);

  await pagina.getByText('Pega aquí el enlace de tu reclamo').waitFor();
  const campo = pagina.getByLabel('Agregar reclamo');

  await campo.fill(`${HOST}/caso/${INEXISTENTE}`);
  await campo.press('Enter');
  await pagina.getByText('No encontramos ese reclamo. Revisa el enlace.').waitFor();
  comprobar(true, 'ruta real: un caso inexistente responde CASO_NO_EXISTE y el panel no lo guarda');

  await campo.fill(`${HOST}/caso/${id}`);
  await campo.press('Enter');
  await pagina.getByText('Reclamo agregado.').waitFor();
  const fila = pagina.locator('.fila').first();
  console.log(`  fila: «${await fila.locator('.titulo').textContent()}» · «${await fila.locator('.estado').textContent()}» · ${await fila.locator('.punto').getAttribute('class')}`);
  comprobar([...origenes].join() === 'null', 'las consultas salen con Origin: null y la ruta las acepta');

  const esperado = process.env.ESPERAR_PUNTO;
  if (esperado) {
    const limite = Date.now() + 180_000;
    let clase = '';
    while (Date.now() < limite) {
      // Ocultar y volver a mostrar el panel fuerza una consulta, como al volver a Deska.
      await pagina.evaluate(() => {
        const sim = (window as unknown as { __simulador: { verse(v: boolean): void } }).__simulador;
        sim.verse(false);
        sim.verse(true);
      });
      await pagina.waitForTimeout(5_000);
      clase = (await fila.locator('.punto').getAttribute('class')) ?? '';
      if (clase.includes(esperado)) break;
    }
    console.log(`  fila: «${await fila.locator('.titulo').textContent()}» · «${await fila.locator('.estado').textContent()}» · ${clase}`);
    comprobar(clase.includes(esperado), `el panel muestra el cambio de estado (punto «${esperado}») sin recargar`);
  }

  comprobar(errores.length === 0, `sin errores en la consola${errores.length ? `: ${errores.join(' · ')}` : ''}`);
  await navegador.close();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
