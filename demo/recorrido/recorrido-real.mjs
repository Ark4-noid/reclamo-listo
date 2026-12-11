// Recorrido suelto del flujo núcleo en el navegador, a 390 px. Fuera de la suite.
// Uso: node recorrido.mjs <base> <carpetaSalida> <raizRepo> [recargar]
// Nunca escribe el correo del buzón de demostración: lo sustituye por [BUZON] en todo lo que guarda.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

const [base, salida, raiz, modo] = process.argv.slice(2);
const require = createRequire(path.join(raiz, 'package.json'));
const { chromium, devices } = require('playwright');

mkdirSync(salida, { recursive: true });
const RELATO = readFileSync(path.join(raiz, 'demo/mx/relato.txt'), 'utf8').trim();
const TICKET = path.join(raiz, 'demo/mx/ticket-coppel.png');
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
const JERGA = /\b(agente de IA|LLM|modelo|prompt|API|token|JSON|pipeline|orquestador|procesar)\b/i;

let buzon = null;                       // se conoce después de aprobar; nunca se imprime
const limpio = (t) => (buzon ? String(t).split(buzon).join('[BUZON]') : String(t));
const t0 = Date.now();
const seg = () => ((Date.now() - t0) / 1000).toFixed(1);
const bitacora = { base, modo: modo ?? null, pasos: [], capturas: [], consola: [], red: [], notas: [] };
const nota = (m) => { bitacora.notas.push(`[${seg()}s] ${m}`); console.log(`[${seg()}s] ${limpio(m)}`); };

const navegador = await chromium.launch();
const contexto = await navegador.newContext({
  ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, locale: 'es-MX',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await contexto.newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bitacora.consola.push(`[${seg()}s] ${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => bitacora.consola.push(`[${seg()}s] pageerror: ${e.message}`));
page.on('response', (r) => {
  const u = new URL(r.url());
  if (u.pathname.startsWith('/api/') && (r.request().method() !== 'GET' || r.status() >= 400)) {
    bitacora.red.push(`[${seg()}s] ${r.request().method()} ${u.pathname}${u.search} → ${r.status()}`);
  }
});
page.on('requestfailed', (r) => bitacora.red.push(`[${seg()}s] FALLÓ ${r.method()} ${r.url()} ${r.failure()?.errorText}`));

const texto = async () => (await page.locator('body').innerText());
const pendientes = [];                  // capturas tomadas antes de conocer el buzón

/** Captura de página completa + texto + comprobaciones de 390 px y de jerga. */
async function captura(nombre) {
  const t = await texto();
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  const archivo = path.join(salida, `${nombre}.png`);
  const mascara = [page.getByText(/\/caso\/[A-Za-z0-9_-]{10,}/), ...(buzon ? [page.getByText(buzon)] : [])];
  await page.screenshot({ path: archivo, fullPage: true, mask: mascara, maskColor: '#111111', animations: 'disabled' });
  const reg = {
    nombre, en: seg(), anchoPagina: ancho, desborda: ancho > 390,
    jerga: t.match(JERGA)?.[0] ?? null, enmascarada: !!buzon && t.includes(buzon), _texto: t,
  };
  bitacora.capturas.push(reg);
  if (!buzon) pendientes.push(reg);
  nota(`captura ${nombre} (ancho ${ancho}${reg.jerga ? `, jerga: ${reg.jerga}` : ''})`);
  return t;
}

async function visible(loc, ms = 5000) {
  try { await loc.first().waitFor({ state: 'visible', timeout: ms }); return true; } catch { return false; }
}
async function comprobar(etiqueta, loc, ms = 5000) {
  const ok = await visible(loc, ms);
  bitacora.pasos.push({ etiqueta, ok, en: seg() });
  console.log(`[${seg()}s] ${ok ? 'OK ' : 'NO '} ${etiqueta}`);
  return ok;
}
const leerCaso = async (id) => (await page.request.get(`${base}/api/casos/${id}`)).json();

try {
  // ---------- Inicio ----------
  await page.goto(base, { waitUntil: 'networkidle' });
  await comprobar('inicio: botón «Hacer mi reclamo»', page.getByRole('button', { name: 'Hacer mi reclamo' }));
  await captura('01-inicio-vacio');
  await page.getByPlaceholder(/Ejemplo: El 21 de noviembre/).fill(RELATO);
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tomar o elegir foto/ }).click();
  await (await selector).setFiles(TICKET);
  await comprobar('inicio: foto cargada («Cambiar foto»)', page.getByRole('button', { name: 'Cambiar foto' }), 15000);
  await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
  await page.getByLabel('Tu correo').fill(PERSONA.correo);
  await captura('02-inicio-lleno');
  const inicioCorrida = Date.now();
  await page.getByRole('button', { name: 'Hacer mi reclamo' }).click();
  await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 30000 });
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).at(-1);
  nota(`caso creado; URL /caso/<id> (${id.length} caracteres)`);

  // ---------- El equipo trabaja: se observa en vivo ----------
  await comprobar('equipo: título «Tu equipo está trabajando»', page.getByRole('heading', { name: 'Tu equipo está trabajando' }), 15000);
  const vivo = [];                       // texto del tablero cada ~700 ms, solo cuando cambia
  let ultimo = '', n = 0, ultimaCaptura = 0, recargado = false, detalleAbierto = false;
  const listo = page.getByRole('heading', { name: 'Tu reclamo está listo. Revísalo.' });
  const tope = Date.now() + 130_000;
  while (Date.now() < tope) {
    if (await listo.isVisible().catch(() => false)) break;
    const t = await texto().catch(() => '');
    if (t !== ultimo) { vivo.push({ en: ((Date.now() - inicioCorrida) / 1000).toFixed(1), texto: t }); ultimo = t; }
    if (!detalleAbierto && /Detective .+directorio|Detective .+@/.test(t)) {
      detalleAbierto = true;
      try {
        await page.getByText('Ver el detalle').nth(1).click({ timeout: 1500 });
        await page.waitForTimeout(400);
        await captura('03-equipo-detalle-investigar');
        bitacora.detalleInvestigar = await texto();
      } catch (e) { nota('no se pudo abrir «Ver el detalle» de Investigar: ' + e.message.split('\n')[0]); }
    }
    if (Date.now() - ultimaCaptura > 3500) {
      ultimaCaptura = Date.now();
      await captura(`03-equipo-${String(++n).padStart(2, '0')}`);
    }
    if (modo === 'recargar' && !recargado && vivo.length >= 5) {
      recargado = true;
      await page.reload();
      nota('recarga a mitad de la corrida');
      await comprobar('equipo: tras recargar sigue el tablero o ya está listo',
        page.getByRole('heading', { name: /Tu equipo está trabajando|Tu reclamo está listo/ }), 15000);
    }
    if (/Algo salió mal|Intentar de nuevo|No pudimos/.test(t)) { nota('pantalla de error durante la corrida'); await captura('03-equipo-error'); break; }
    await page.waitForTimeout(700);
  }
  bitacora.vivo = vivo;
  const duracion = ((Date.now() - inicioCorrida) / 1000).toFixed(1);
  const quedoListo = await comprobar(`aprobación: título «Tu reclamo está listo. Revísalo.» (a los ${duracion} s del toque)`, listo, 5000);
  if (!quedoListo) { await captura('04-no-quedo-listo'); throw new Error('La corrida no llegó a listo_para_aprobar'); }

  // ---------- Tú apruebas ----------
  await page.waitForTimeout(1500);
  const tAprobacion = await captura('04-aprobacion');
  const previo = await leerCaso(id);
  bitacora.casoListo = previo;           // se limpia del buzón al guardar
  await comprobar('aprobación: «Lo que entendimos»', page.getByText('Lo que entendimos'));
  await comprobar('aprobación: «Lo que dice la ley»', page.getByText('Lo que dice la ley'));
  await comprobar('aprobación: «A dónde va»', page.getByText('A dónde va'));
  await comprobar('aprobación: «Lo encontramos en:»', page.getByText(/Lo encontramos en:/));
  await comprobar('aprobación: aviso «Modo demostración:»', page.getByText(/Modo demostración:/));
  await comprobar('aprobación: «Revisada:»', page.getByText(/Revisada:/));
  await comprobar('aprobación: enlace «Ver PDF»', page.getByRole('link', { name: 'Ver PDF' }));
  await comprobar('aprobación: frase del recordatorio con fecha', page.getByText(/El .+ te recordamos revisar si te respondieron\./));
  await comprobar('aprobación: botón «Aprobar y enviar»', page.getByRole('button', { name: 'Aprobar y enviar' }));
  try {
    await page.getByText('Lo que descartamos').click({ timeout: 3000 });
    await page.waitForTimeout(500);
    bitacora.descartadosTexto = await texto();
    const tarjeta = page.locator('section, div').filter({ hasText: 'A dónde va' }).filter({ hasText: 'Lo que descartamos' }).last();
    await tarjeta.screenshot({ path: path.join(salida, '04c-a-donde-va-descartados.png') });
    await captura('04c-aprobacion-descartados-abierto');
  } catch (e) { nota('no se pudo abrir «Lo que descartamos»: ' + e.message.split('\n')[0]); }
  // Vista del tablero ya terminado, si la pantalla lo deja abrir (historial del equipo).
  for (const rotulo of [/Ver cómo trabajó (el|tu) equipo/, /Cómo trabajó (el|tu) equipo/, /Ver el trabajo del equipo/]) {
    const b = page.getByText(rotulo).first();
    if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(600); await captura('04b-aprobacion-equipo-abierto'); break; }
  }
  // Recorre la pantalla por tramos de una pantalla de teléfono, como la ve la persona.
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0, k = 1; y < alto && k <= 8; y += 780, k++) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(salida, `04-aprobacion-tramo-${k}.png`) });
  }
  bitacora.capturas.push({ nombre: '04-aprobacion-tramo-*', en: seg(), _texto: tAprobacion });
  pendientes.push({ nombre: '04-aprobacion-tramo-*', _texto: tAprobacion });

  // PDF antes de aprobar.
  const pdf1 = await page.request.get(`${base}/api/casos/${id}/pdf`);
  const bytes1 = await pdf1.body();
  writeFileSync(path.join(salida, 'reclamo-antes.pdf'), bytes1);
  nota(`PDF antes de aprobar: ${pdf1.status()} ${pdf1.headers()['content-type']} ${bytes1.length} bytes, disposición: ${pdf1.headers()['content-disposition'] ?? '—'}`);

  // ---------- Aprobar (doble toque) ----------
  const aprobaciones = [];
  page.on('response', (r) => { if (r.url().endsWith('/aprobar')) aprobaciones.push(r.status()); });
  const tAprobar = Date.now();
  await page.getByRole('button', { name: 'Aprobar y enviar' }).dblclick();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(salida, '05-aprobando.png') });
  const tAprobando = await texto();
  pendientes.push({ nombre: '05-aprobando', _texto: tAprobando });
  bitacora.capturas.push({ nombre: '05-aprobando', en: seg(), _texto: tAprobando });
  const enviado = await comprobar('enviado: título «Listo. Tu reclamo fue enviado.»', page.getByRole('heading', { name: 'Listo. Tu reclamo fue enviado.' }), 45000);
  nota(`aprobar tardó ${((Date.now() - tAprobar) / 1000).toFixed(1)} s; llamadas a /aprobar: ${JSON.stringify(aprobaciones)}`);
  const despues = await leerCaso(id);
  buzon = despues?.caso?.envio?.para ?? null;
  nota(`estado tras aprobar: ${despues?.caso?.estado}; correo: ${despues?.caso?.envio?.correo?.estado}; buzón conocido: ${buzon ? 'sí' : 'no'}; copia a la persona: ${despues?.caso?.envio?.copiaALaPersona}; aviso: ${despues?.caso?.seguimiento?.aviso?.estado ?? despues?.caso?.seguimiento?.aviso ?? '—'}`);
  bitacora.casoEnviado = despues;
  if (!enviado) { await captura('06-no-enviado'); throw new Error('No llegó a la pantalla de enviado'); }

  // ---------- Enviado ----------
  await page.waitForTimeout(800);
  await captura('06-enviado');
  await comprobar('enviado: «Carta enviada a»', page.getByText(/Carta enviada a/));
  await comprobar('enviado: adjuntos «reclamo.pdf, ticket.»', page.getByText(/reclamo\.pdf, ticket\./));
  await comprobar('enviado: «Te recordamos revisar si te respondieron»', page.getByText(/Te recordamos revisar si te respondieron/));
  await comprobar('enviado: «Guarda este enlace…»', page.getByText(/Guarda este enlace para volver a tu reclamo:/));
  const descargar = page.getByRole('link', { name: 'Descargar PDF' }).first();
  if (await comprobar('enviado: enlace «Descargar PDF»', descargar)) {
    nota(`«Descargar PDF»: href=${(await descargar.getAttribute('href'))?.replace(id, '<id>')} download=${await descargar.getAttribute('download')} target=${await descargar.getAttribute('target')}`);
    // Descarga real por toque.
    const espera = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    const emergente = contexto.waitForEvent('page', { timeout: 15000 }).catch(() => null);
    await descargar.click();
    const d = await Promise.race([espera, emergente.then(() => null), page.waitForTimeout(8000).then(() => null)]);
    if (d) { await d.saveAs(path.join(salida, 'reclamo-descargado.pdf')); nota(`descarga por toque: ${d.suggestedFilename()}`); }
    else nota(`el toque en «Descargar PDF» no produjo una descarga; URL actual termina en ${new URL(page.url()).pathname.replace(id, '<id>')}, pestañas: ${contexto.pages().length}`);
    for (const p of contexto.pages()) if (p !== page) await p.close();
    if (!/\/caso\//.test(page.url())) { await page.goBack(); }
  }
  const pdf2 = await page.request.get(`${base}/api/casos/${id}/pdf`);
  const bytes2 = await pdf2.body();
  writeFileSync(path.join(salida, 'reclamo-despues.pdf'), bytes2);
  nota(`PDF después de aprobar: ${pdf2.status()} ${bytes2.length} bytes; iguales antes y después: ${Buffer.compare(bytes1, bytes2) === 0}`);

  // ---------- Toca seguimiento ----------
  const titulo = page.getByRole('heading', { name: /¿Te respondió/ });
  const prog = Date.parse(despues.caso.seguimiento?.programadoPara ?? '') - Date.parse(despues.ahora);
  nota(`recordatorio programado a ${Math.round(prog / 1000)} s de la aprobación`);
  let llego = false;
  if (Number.isFinite(prog) && prog <= 150_000) {
    llego = await comprobar('seguimiento: la página abierta cambia sola a «¿Te respondió…?»', titulo, prog + 25_000);
  }
  if (!llego) {
    const atajo = page.getByText('¿Ya te respondieron?');
    if (await comprobar('seguimiento: enlace «¿Ya te respondieron?»', atajo)) { await atajo.click(); await comprobar('seguimiento: título tras el enlace', titulo); }
  }
  await captura('07-seguimiento');

  // ---------- Escalado: texto para Profeco ----------
  await page.getByRole('button', { name: 'No me han respondido' }).click();
  await comprobar('escalado: título «Sigamos: tu reclamo ante Profeco está listo»', page.getByRole('heading', { name: 'Sigamos: tu reclamo ante Profeco está listo' }), 20000);
  await page.waitForTimeout(600);
  await captura('08-escalado');
  await comprobar('escalado: «Mi domicilio: [TU DOMICILIO]»', page.getByText(/Mi domicilio: \[TU DOMICILIO\]/));
  await comprobar('escalado: paso «Entra a Concilianet y crea tu cuenta.»', page.getByText('Entra a Concilianet y crea tu cuenta.'));
  const portal = page.getByRole('link', { name: 'Ir a Concilianet' });
  if (await comprobar('escalado: enlace «Ir a Concilianet»', portal)) nota(`«Ir a Concilianet»: href=${await portal.getAttribute('href')} target=${await portal.getAttribute('target')}`);
  await page.getByRole('button', { name: 'Copiar texto' }).click();
  await comprobar('escalado: «Copiado ✓»', page.getByText('Copiado ✓'));
  const copiado = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  const final = await leerCaso(id);
  bitacora.casoEscalado = final;
  bitacora.textoProfeco = copiado;
  nota(`estado final: ${final.caso.estado}; texto copiado igual al guardado: ${copiado === final.caso.escalamiento?.texto}; largo ${copiado.length}`);
  // Volver a abrir el enlace guardado.
  await page.goto(`${base}/caso/${id}`, { waitUntil: 'networkidle' });
  await comprobar('enlace guardado: abre el caso en escalado', page.getByRole('heading', { name: 'Sigamos: tu reclamo ante Profeco está listo' }), 15000);
} catch (e) {
  nota(`ERROR del recorrido: ${e.message}`);
  try { await captura('99-error'); } catch { /* sin página */ }
} finally {
  // ¿Alguna captura tomada antes de conocer el buzón lo mostraba?
  for (const c of pendientes) c.mostrabaBuzon = buzon ? c._texto.includes(buzon) : null;
  for (const c of bitacora.capturas) { c.muestraBuzonSinMascara = buzon ? (c._texto.includes(buzon) && !c.enmascarada) : null; c.texto = limpio(c._texto); delete c._texto; }
  writeFileSync(path.join(salida, 'bitacora.json'), limpio(JSON.stringify(bitacora, null, 2)));
  console.log('capturas con el buzón a la vista (sin máscara):', bitacora.capturas.filter((c) => c.muestraBuzonSinMascara).map((c) => c.nombre));
  console.log('consola:', bitacora.consola.length, 'red:', bitacora.red.length);
  await navegador.close();
}
