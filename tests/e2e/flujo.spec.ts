// Flujo completo en el navegador, en 390 px, con USE_FAKES=1.
// Se escribe contra los textos exactos de docs/spec/05-ui.md y los papeles accesibles, no contra clases.
import { expect, test, type Page, type Request } from '@playwright/test';
import {
  BUZON_DEMO, ESPERA_MAXIMA_RECORDATORIO_S, PERSONA, RELATO, RUTA_TICKET,
  aprobacion, aprobar, leer, segundosParaElRecordatorio,
} from './apoyo/caso';

const AVISO_LEGAL =
  'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. La carta cita la ley de protección ' +
  'al consumidor para respaldar tu petición, pero no reemplaza la opinión de un abogado. Tú decides si la envías.';

const PALABRAS_PROHIBIDAS = /\b(agente de IA|LLM|modelo|prompt|API|token|JSON|pipeline|orquestador|procesar)\b/i;

const botonPrincipal = (page: Page) => page.getByRole('button', { name: 'Hacer mi reclamo' });

/** Abre el inicio y espera a que la interfaz esté lista. */
async function abrirInicio(page: Page): Promise<void> {
  await page.goto('/');
  await expect(botonPrincipal(page)).toBeVisible();
}

/** Anota las llamadas de la página a una ruta de la API. */
function registrar(page: Page, sufijo: string): Request[] {
  const vistas: Request[] = [];
  page.on('request', r => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith(sufijo)) vistas.push(r);
  });
  return vistas;
}

async function estados(peticiones: Request[]): Promise<number[]> {
  return Promise.all(peticiones.map(async r => (await r.response())?.status() ?? 0));
}

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(ancho, 'la página no se desborda a lo ancho en 390 px').toBeLessThanOrEqual(390);
}

async function sinJerga(page: Page): Promise<void> {
  const texto = await page.locator('body').innerText();
  expect(texto.match(PALABRAS_PROHIBIDAS)?.[0] ?? null, 'CA-19: sin términos técnicos en pantalla').toBeNull();
}

async function llenarFormulario(page: Page): Promise<void> {
  await page.getByPlaceholder(/Ejemplo: El 21 de noviembre compré una pantalla en Coppel/).fill(RELATO);
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tomar o elegir foto/ }).click();
  await (await selector).setFiles(RUTA_TICKET);
  await expect(page.getByRole('button', { name: 'Cambiar foto' })).toBeVisible();
  await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
  await page.getByLabel('Tu correo').fill(PERSONA.correo);
}

/**
 * El mensaje «Coordinador, para Derechos» del hilo «Lo que hizo tu equipo», con el texto real.
 * El hilo muestra los últimos cuatro mensajes: si ya hay más, «Ver todo» abre el resto.
 */
async function traspasoADerechosVisible(page: Page): Promise<void> {
  const mensaje = page.getByRole('region', { name: 'Lo que hizo tu equipo' }).getByRole('listitem')
    .filter({ hasText: 'Coordinador' })
    .filter({ hasText: 'para Derechos' })
    .filter({ hasText: 'comprada el 21 de noviembre en Coppel' });
  await expect(async () => {
    const verTodo = page.getByRole('button', { name: /^Ver todo/ });
    if (await verTodo.isVisible()) await verTodo.click();
    await expect(mensaje).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}

/** En celular, «Lo que entendimos», «Lo que dice la ley» y «A dónde va» van plegados (v2, 02-ui-responsiva.md §3). */
async function abrirPlegables(page: Page): Promise<void> {
  for (const plegable of await page.locator('main details[data-plegable]').all()) {
    if ((await plegable.getAttribute('open')) === null) await plegable.locator('summary').first().click();
  }
}

function idDelCaso(page: Page): string {
  const id = new URL(page.url()).pathname.split('/').filter(Boolean).at(-1);
  if (!id) throw new Error(`No hay id de caso en ${page.url()}`);
  return id;
}

test.describe('Navegador · caso de México en 390 px', () => {
  test.beforeEach(({ page }) => {
    expect(page.viewportSize()?.width).toBe(390);
  });

  test('inicio: textos, botón apagado y lo que falta', async ({ page }) => {
    await abrirInicio(page);

    // El nombre lo trae el logo del marco común; la página no lo repite.
    await expect(page.getByRole('link', { name: 'Reclamo Listo, inicio' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '¿Compraste algo y salió malo?' })).toBeVisible();
    await expect(page.getByText('Cuéntanos qué pasó. Nosotros hacemos el reclamo: lo escribimos, lo enviamos y te recordamos darle seguimiento.')).toBeVisible();
    await expect(page.getByRole('heading', { name: '1. Cuéntanos qué pasó' })).toBeVisible();
    await expect(page.getByText('Di qué compraste, cuándo, qué falló y qué quieres: cambio, reparación o tu dinero.')).toBeVisible();
    await expect(page.getByRole('heading', { name: '2. Sube la foto de tu ticket' })).toBeVisible();
    await expect(page.getByText('Guardamos la foto 14 días y la adjuntamos a tu reclamo. Si muestra datos que no quieres compartir, tápalos antes de fotografiar.')).toBeVisible();
    await expect(page.getByRole('heading', { name: '3. ¿A nombre de quién va el reclamo?' })).toBeVisible();
    await expect(page.getByText('La tienda te responderá a este correo. No pedimos CURP ni otros datos.')).toBeVisible();
    await expect(page.getByText('No se envía nada sin que tú lo apruebes.')).toBeVisible();
    // El aviso corto vive en el pie común (MarcoSitio), en todas las páginas.
    await expect(page.getByRole('contentinfo').getByText('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.')).toBeVisible();
    // Con un solo país activo no se pregunta dónde compró.
    await expect(page.getByText('¿Dónde compraste?')).toHaveCount(0);

    await expect(botonPrincipal(page)).toBeDisabled();
    await expect(page.getByText(/^Te falta: /)).toBeVisible();

    // Un relato de menos de 15 caracteres no alcanza.
    await llenarFormulario(page);
    await expect(botonPrincipal(page)).toBeEnabled();
    await expect(page.getByText(/^Te falta: /)).toHaveCount(0);
    await page.getByPlaceholder(/Ejemplo: El 21 de noviembre/).fill('Muy corto');
    await expect(botonPrincipal(page)).toBeDisabled();

    await sinDesbordeHorizontal(page);
    await sinJerga(page);
  });

  test('relato escrito y foto → equipo → recarga a mitad → aprobar con doble toque → seguimiento → escalado', async ({ page, context }) => {
    await abrirInicio(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const llamadasProcesar = registrar(page, '/procesar');
    const llamadasAprobar = registrar(page, '/aprobar');

    // --- Inicio: contar, subir la foto, tocar «Hacer mi reclamo» ---
    await llenarFormulario(page);
    await botonPrincipal(page).click();
    await page.waitForURL(/\/caso\/[^/]+$/);
    const id = idDelCaso(page);

    // --- El equipo trabaja ---
    await expect(page.getByRole('heading', { name: 'Tu equipo está en tu caso.' })).toBeVisible();
    await expect(page.getByText('Toma cerca de un minuto. Puedes cerrar la página y volver: seguimos trabajando.')).toBeVisible();
    for (const paso of ['Contar', 'El equipo trabaja', 'Tú apruebas', 'Enviado']) {
      await expect(page.getByRole('listitem').filter({ hasText: paso }).first()).toBeVisible();
    }
    await expect(page.getByText('Lector').first()).toBeVisible();
    await expect(page.getByText('Escucha').first()).toBeVisible();

    // CA-09 y CA-11: el paso real de Derechos, con Detective abierto a su lado.
    await expect(page.getByText('Consultando la Ley Federal de Protección al Consumidor')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Detective').first()).toBeVisible();
    await traspasoADerechosVisible(page);
    await sinDesbordeHorizontal(page);

    // --- CA-21: recarga a mitad de la corrida ---
    const antes = await leer(page.request, id);
    expect(antes.caso).toMatchObject({ estado: 'procesando', corridas: 1 });
    expect(llamadasProcesar, 'la página llamó una vez a procesar, con el caso en recibido').toHaveLength(1);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Tu equipo está en tu caso.' })).toBeVisible();
    // Lo ya hecho se recupera con la lectura del caso y sigue a la vista después de recargar.
    await traspasoADerechosVisible(page);

    // --- Tú apruebas ---
    await expect(page.getByRole('heading', { name: 'Tu carta está lista.' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Reclamo a Coppel', { exact: true })).toBeVisible();
    const listo = await leer(page.request, id);
    expect(listo.caso, 'la recarga no duplicó la corrida').toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, runId: antes.caso.runId });
    // Con el caso en `procesando`, la página recargada no vuelve a llamar a `procesar` (05-ui.md, sección 3).
    expect(await estados(llamadasProcesar), 'una sola llamada a procesar en todo el recorrido').toEqual([202]);

    await abrirPlegables(page);
    await expect(page.getByText('Lo que entendimos')).toBeVisible();
    await expect(page.getByText('$8,999.00').first()).toBeVisible();
    await expect(page.getByText('21 de noviembre').first()).toBeVisible();
    await expect(page.getByRole('link', { name: '¿Algo está mal? Empieza de nuevo' })).toBeVisible();
    await expect(page.getByText('Lo que dice la ley')).toBeVisible();
    for (const articulo of ['82', '92', '93']) {
      await expect(page.getByText(`artículo ${articulo} de la Ley Federal de Protección al Consumidor`).first()).toBeVisible();
    }
    await expect(page.getByRole('link', { name: 'Ver la ley' }).first()).toHaveAttribute('href', /diputados\.gob\.mx/);
    await expect(page.getByText('A dónde va')).toBeVisible();
    await expect(page.getByText('atencion@coppel.com').first()).toBeVisible();
    await expect(page.getByText(/Lo encontramos en:/)).toBeVisible();
    // CA-17: la pantalla dice que el correo va a un buzón de prueba.
    await expect(page.getByText(/Modo demostración:/)).toBeVisible();
    await expect(page.getByText(/el correo se envía a un buzón de prueba, no a la tienda\./)).toBeVisible();
    await expect(page.getByText('Por lo anterior, solicito el cambio del producto por uno nuevo.')).toBeVisible();
    await expect(page.getByText(/Revisada:/)).toBeVisible();
    await expect(page.getByText(/tono respetuoso · datos iguales a tu ticket · ley verificada/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver PDF' })).toBeVisible();
    await expect(page.getByText(/Enviaremos la carta con tu ticket adjunto\. El .+ te recordamos revisar si te respondieron\./)).toBeVisible();
    await expect(page.getByText(AVISO_LEGAL)).toBeVisible(); // CA-18
    await sinDesbordeHorizontal(page);
    await sinJerga(page);

    // --- CA-05: doble toque en «Aprobar y enviar» ---
    expect(llamadasAprobar, 'CA-16: nada se aprueba solo').toHaveLength(0);
    await page.getByRole('button', { name: 'Aprobar y enviar' }).dblclick();
    await expect(page.getByRole('heading', { name: 'Tu carta va en camino.' })).toBeVisible({ timeout: 20_000 });
    expect(llamadasAprobar, 'el segundo toque no vuelve a llamar a la API').toHaveLength(1);
    expect(await estados(llamadasAprobar)).toEqual([200]);

    // Una segunda pestaña que aprueba recibe el mismo envío: un solo correo.
    const enviado = await leer(page.request, id);
    expect(enviado.caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho', clave: `correo:${id}:v1` } } });
    const { caso: repetido } = await aprobacion(await aprobar(page.request, id));
    expect(repetido.envio).toEqual(enviado.caso.envio);
    expect(repetido.seguimiento).toEqual(enviado.caso.seguimiento);

    // --- Enviado ---
    expect(enviado.caso.envio!.para).toBe('buzon-de-prueba@example.invalid');
    expect(await (await page.request.get(`/api/casos/${id}`)).text()).not.toContain(BUZON_DEMO);
    await expect(page.getByText('Carta enviada al buzón de prueba', { exact: true })).toBeVisible();
    await expect(page.getByText('El buzón de prueba', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(BUZON_DEMO);
    await expect(page.locator('body')).not.toContainText('buzon-de-prueba@example.invalid');
    await expect(page.getByText(/Te recordamos revisar si te respondieron/)).toBeVisible();
    await expect(page.getByText(/reclamo\.pdf, ticket\.jpg/)).toBeVisible();
    await expect(page.getByText(PERSONA.correo).first()).toBeVisible();
    await expect(page.getByText('La tienda te responderá a tu correo. Nosotros no vemos tu buzón: por eso te recordamos revisarlo.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Descargar PDF' }).first()).toHaveAttribute('href', new RegExp(`/api/casos/${id}/pdf`));
    await expect(page.getByText('No necesitas cuenta. Este enlace es tu caso: guárdalo.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();
    await sinDesbordeHorizontal(page);

    // --- Toca seguimiento: llega sola (CA-07) si el recordatorio está cerca; si no, por el enlace ---
    const titulo = page.getByRole('heading', { name: '¿Ya te respondió Coppel?' });
    const faltan = segundosParaElRecordatorio(enviado);
    if (faltan <= ESPERA_MAXIMA_RECORDATORIO_S) {
      await expect(titulo, 'la página abierta cambia sola, sin recargar').toBeVisible({ timeout: (faltan + 15) * 1000 });
      expect((await leer(page.request, id)).caso.estado).toBe('toca_seguimiento');
    } else {
      await page.getByText('¿Ya te respondieron?').click();
      await expect(titulo).toBeVisible();
    }
    await expect(page.getByText(/Enviamos tu reclamo el .+\. Revisa tu correo y cuéntanos\./)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sí, se resolvió' })).toBeVisible();
    await expect(page.getByText('Me respondieron, pero no me sirve')).toBeVisible();

    // --- Escalado ---
    await page.getByRole('button', { name: 'No me han respondido' }).click();
    await expect(page.getByRole('heading', { name: 'Sigamos: tu queja ante Profeco está lista' })).toBeVisible();
    // N5: el botón tocado ya no está; el foco pasa al título de la pantalla nueva.
    await expect(page.getByRole('heading', { level: 1, name: 'Sigamos: tu queja ante Profeco está lista' })).toBeFocused();
    // N1: quien dijo «No me han respondido» lleva esa frase en la queja.
    await expect(page.getByText(/envié un reclamo por escrito a la empresa y no he recibido respuesta\./)).toBeVisible();
    await expect(page.getByText('Profeco cita a la empresa a conciliar en línea. Es gratis. La presentas tú desde tu cuenta de Concilianet; nosotros te dejamos todo escrito.')).toBeVisible();
    await expect(page.getByText(/Mi domicilio: \[TU DOMICILIO\]/)).toBeVisible();
    await expect(page.getByText('Entra a Concilianet y crea tu cuenta.')).toBeVisible();
    // «Qué adjuntar» nombra el PDF como de verdad baja (Content-Disposition), no «reclamo.pdf».
    const descarga = await page.request.get(`/api/casos/${id}/pdf`);
    const nombrePdf = /filename="([^"]+)"/.exec(descarga.headers()['content-disposition'] ?? '')?.[1];
    expect(nombrePdf).toMatch(/^reclamo-[a-z0-9-]+\.pdf$/);
    await expect(page.getByText(`Carta de reclamo en PDF (${nombrePdf})`)).toBeVisible();
    await expect(page.getByText('(reclamo.pdf)')).toHaveCount(0);

    await page.getByRole('button', { name: 'Copiar texto' }).click();
    await expect(page.getByText('Copiado ✓')).toBeVisible();
    const escalado = await leer(page.request, id);
    expect(escalado.caso.estado).toBe('escalado');
    // El portapapeles de Windows devuelve los saltos de línea como \r\n: se comparan normalizados.
    const copiado = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(copiado).toBe(escalado.caso.escalamiento!.texto);

    const portal = page.getByRole('link', { name: 'Ir a Concilianet' });
    await expect(portal).toHaveAttribute('href', escalado.caso.escalamiento!.portalUrl ?? /^$/);
    // 05-ui.md, sección 3.5: el portal se abre en otra pestaña, para no sacar a la persona de su reclamo.
    // Comprobaciones «soft»: si fallan, la prueba falla igual, pero el resto del recorrido se sigue revisando.
    await expect.soft(portal, 'P2-1: «Ir a Concilianet» abre en otra pestaña').toHaveAttribute('target', '_blank');
    await expect.soft(portal, 'P2-1: el enlace al portal no es una descarga').not.toHaveAttribute('download');
    await sinDesbordeHorizontal(page);
    await sinJerga(page);

    // Volver con el enlace del caso muestra el mismo final.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sigamos: tu queja ante Profeco está lista' })).toBeVisible();
    expect(await estados(llamadasProcesar), 'un caso terminado no vuelve a correr').toHaveLength(1);
  });

  test('«Sí, se resolvió» cierra el caso', async ({ page }) => {
    await abrirInicio(page);
    await llenarFormulario(page);
    await botonPrincipal(page).click();
    await page.waitForURL(/\/caso\/[^/]+$/);
    const id = idDelCaso(page);

    await expect(page.getByRole('heading', { name: 'Tu carta está lista.' })).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
    await expect(page.getByRole('heading', { name: 'Tu carta va en camino.' })).toBeVisible({ timeout: 20_000 });

    // Sin esperar la fecha: «¿Ya te respondieron?» lleva al seguimiento.
    await page.getByText('¿Ya te respondieron?').click();
    await expect(page.getByRole('heading', { level: 1, name: /¿Ya te respondió/ })).toBeFocused();
    await page.getByRole('button', { name: 'Sí, se resolvió' }).click();
    await expect(page.getByText('¡Qué bueno! Reclamo resuelto.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: '¡Qué bueno! Reclamo resuelto.' })).toBeFocused();
    await expect(page.getByText('Guardamos tu carta 14 días por si la necesitas.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Descargar PDF' })).toBeVisible();
    await expect(page.getByText('Hacer otro reclamo')).toBeVisible();
    expect((await leer(page.request, id)).caso.estado).toBe('resuelto');
  });

  test('un caso que no existe ofrece hacer un reclamo', async ({ page }) => {
    await abrirInicio(page);
    await page.goto('/caso/no-existe');
    await expect(page.getByText('No encontramos este reclamo.')).toBeVisible();
    await page.getByText('Hacer un reclamo', { exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(botonPrincipal(page)).toBeVisible();
  });
});

// QA del 12-12, N1: la tercera respuesta se registra como lo que es y la queja no afirma un hecho falso.
test('«Me respondieron, pero no me sirve»: la queja dice que la empresa respondió, no que no hubo respuesta', async ({ page }) => {
  await abrirInicio(page);
  await llenarFormulario(page);
  await botonPrincipal(page).click();
  await page.waitForURL(/\/caso\/[^/]+$/);
  const id = idDelCaso(page);

  await expect(page.getByRole('heading', { name: 'Tu carta está lista.' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Aprobar y enviar' }).click();
  await expect(page.getByRole('heading', { name: 'Tu carta va en camino.' })).toBeVisible({ timeout: 20_000 });

  await page.getByText('¿Ya te respondieron?').click();
  await page.getByRole('button', { name: 'Me respondieron, pero no me sirve' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sigamos: tu queja ante Profeco está lista' })).toBeFocused();

  await expect(page.getByText(/La empresa me respondió, pero su respuesta no resuelve el problema\./)).toBeVisible();
  await expect(page.getByText(/no he recibido respuesta/)).toHaveCount(0);
  const { caso } = await leer(page.request, id);
  expect(caso.estado).toBe('escalado');
  expect(caso.seguimiento?.respuesta).toBe('no_sirve');
  expect(caso.escalamiento?.texto).not.toMatch(/no he recibido respuesta/);
  // N1b: la queja lleva el nombre con que se firmó, no el marcador.
  expect(caso.escalamiento?.texto).not.toContain('[Tu nombre]');

  await page.goto('/mis-casos');
  await expect(page.locator(`[data-caso="${id}"]`)).toContainText('La respuesta no te sirvió');
});
