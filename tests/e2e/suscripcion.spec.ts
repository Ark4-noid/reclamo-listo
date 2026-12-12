// «Cancela a tiempo» de punta a punta, en 390 px y con servicios falsos.
// Se corre con: USE_FAKES=1 SUSCRIPCIONES=1 E2E_SUSCRIPCIONES=1 npm run e2e
// (docs/spec/suscripciones/03-plan-construccion.md, sección 7).
//
// Qué se omite lo deciden SOLO dos variables de la terminal, nunca una respuesta del servidor:
//   SUSCRIPCIONES=1        enciende el módulo en el servidor de pruebas. Sin ella el archivo se omite entero.
//   E2E_SUSCRIPCIONES=1    corre todo: API y navegador. Cero omisiones.
//   E2E_SUSCRIPCIONES=api  corre solo la parte por API (mientras las pantallas de N2 no estén en main).
//   (sin E2E_SUSCRIPCIONES) el archivo se omite entero: así el e2e de reclamos se puede correr con la
//                          bandera encendida mientras faltan piezas del módulo.
// Con el control encendido, una ruta o una pantalla ausente hace FALLAR la prueba.
// Se escribe contra los textos exactos de docs/spec/suscripciones/01-flujo-y-pantallas.md y los contratos.
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type APIResponse, type Page, type Request } from '@playwright/test';
import {
  DecidirRespuesta, ProcesarRespuesta, RespuestaError, SuscripcionConEventos,
  type EventoCaso, type Suscripcion,
} from '@/contracts';

const RUTA_CAPTURA = 'demo/suscripcion/bienvenida-cine-demo.png';
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
/** `DEMO_INBOX` en `webServer.env` de playwright.config.ts. */
const BUZON_DEMO = 'tienda-demo@example.com';
const BANDERA = process.env.SUSCRIPCIONES === '1' || process.env.SUSCRIPCIONES === 'true';
const ALCANCE = process.env.E2E_SUSCRIPCIONES ?? '';
const CORRE_API = BANDERA && (ALCANCE === '1' || ALCANCE === 'api');
const CORRE_NAVEGADOR = BANDERA && ALCANCE === '1';

/** Secuencia de 02-agentes-y-contratos.md, sección 10: tipo y quién lo emite. */
const firma = (e: EventoCaso): string => {
  if (e.tipo === 'agente.mensaje') return `${e.tipo} ${e.de}>${e.para}`;
  return 'agente' in e ? `${e.tipo} ${e.agente}` : e.tipo;
};

// ---------- Llamadas por HTTP ----------

async function crear(request: APIRequestContext, campos: Record<string, string> = PERSONA): Promise<string> {
  const r = await request.post('/api/suscripciones', {
    multipart: { ...campos, captura: { name: 'bienvenida.png', mimeType: 'image/png', buffer: readFileSync(RUTA_CAPTURA) } },
  });
  expect(r.status(), await r.text()).toBe(201);
  const { id } = (await r.json()) as { id: string };
  expect(id).toBeTruthy();
  return id;
}

const procesar = (request: APIRequestContext, id: string, cuerpo?: { fechaCobroManual?: string }) =>
  request.post(`/api/suscripciones/${id}/procesar`, cuerpo ? { data: cuerpo } : {});

const decidir = (request: APIRequestContext, id: string, decision: 'cancelar' | 'mantener') =>
  request.post(`/api/suscripciones/${id}/decidir`, { data: { decision } });

async function leer(request: APIRequestContext, id: string, desde?: number): Promise<SuscripcionConEventos> {
  const r = await request.get(`/api/suscripciones/${id}${desde === undefined ? '' : `?desde=${desde}`}`);
  expect(r.status(), await r.text()).toBe(200);
  return SuscripcionConEventos.parse(await r.json());
}

async function codigoDe(r: APIResponse): Promise<string> {
  return RespuestaError.parse(await r.json()).error.codigo;
}

/** Sondea como la página, cada segundo, hasta que el registro llega a uno de los estados. */
async function hasta(
  request: APIRequestContext, id: string, estados: readonly Suscripcion['estado'][], segundos = 60,
): Promise<SuscripcionConEventos> {
  let ultima = await leer(request, id);
  const tope = Date.now() + segundos * 1000;
  while (!estados.includes(ultima.suscripcion.estado) && Date.now() < tope) {
    await new Promise(r => setTimeout(r, 1000));
    ultima = await leer(request, id);
  }
  expect(estados, `estado final: ${ultima.suscripcion.estado}`).toContain(ultima.suscripcion.estado);
  return ultima;
}

/** Crea, procesa y espera a `vigilando`. */
async function registrada(request: APIRequestContext): Promise<SuscripcionConEventos> {
  const id = await crear(request);
  expect((await procesar(request, id)).status()).toBe(202);
  return hasta(request, id, ['vigilando']);
}

const segundosParaElAviso = (l: SuscripcionConEventos): number =>
  Math.ceil((Date.parse(l.suscripcion.aviso!.instante) - Date.parse(l.ahora)) / 1000);

test.describe('Suscripciones · «Cancela a tiempo» con servicios falsos', () => {

  // ------------------------------------------------------------------
  // Por la API
  // ------------------------------------------------------------------
  test.describe('API', () => {
    test.describe.configure({ mode: 'parallel' });
    test.skip(!CORRE_API, 'Se corre con SUSCRIPCIONES=1 y E2E_SUSCRIPCIONES=1 (o E2E_SUSCRIPCIONES=api)');

    test('registrar → corrida → vigilando → llega el aviso → cancelar dos veces a la vez: una sola solicitud', async ({ request }) => {
      const id = await crear(request);

      // CS-09: recién creada, nada ha salido ni se ha decidido.
      const nueva = await leer(request, id);
      expect(nueva.suscripcion).toMatchObject({ estado: 'recibido', corridas: 0, aviso: null, decision: null, persona: PERSONA });

      // Dos `procesar` seguidos inician una sola corrida.
      const primera = await procesar(request, id);
      expect(primera.status()).toBe(202);
      const { runId } = ProcesarRespuesta.parse(await primera.json());
      const segunda = await procesar(request, id);
      expect(segunda.status()).toBe(200);
      expect(ProcesarRespuesta.parse(await segunda.json()).runId).toBe(runId);

      // CS-01: llega a `vigilando` sin otra acción.
      const lista = await hasta(request, id, ['vigilando']);
      const s = lista.suscripcion;
      expect(s).toMatchObject({ corridas: 1, runId, decision: null, error: null });
      expect(s.datos).toMatchObject({ servicio: 'Cine Demo', plan: 'Estándar', monto: 149, moneda: 'MXN', diasPrueba: 7 });
      expect(s.canal).toMatchObject({ tipo: 'pagina', verificado: true, demostracion: true, pasosVerificados: true });
      expect(s.canal!.urlCancelacion).toMatch(/\/demo\/cine-demo\/cancelar$/);
      expect(s.canal!.pasos).toHaveLength(3);
      // El enlace de pausa queda descartado, nunca como cancelación.
      expect(s.canal!.descartados.map(d => d.valor).join(' ')).toMatch(/\/demo\/cine-demo\/pausar/);
      expect(s.solicitud).toMatchObject({ asunto: 'Solicitud de cancelación de mi suscripción a Cine Demo', origen: 'plantilla', correoContacto: PERSONA.correo });

      // Eventos: empiezan en `procesando`, terminan en `caso.listo`, con los cuatro del equipo.
      const firmas = lista.eventos.map(firma);
      expect(lista.eventos.map(e => e.seq)).toEqual(lista.eventos.map((_, i) => i + 1));
      expect(firmas[0]).toBe('caso.estado');
      expect(firmas.at(-1)).toBe('caso.listo');
      for (const agente of ['lector', 'detective', 'redactor', 'revisor']) {
        expect(firmas.indexOf(`agente.inicio ${agente}`), `inicio de ${agente}`).toBeGreaterThan(-1);
        expect(firmas.indexOf(`agente.resultado ${agente}`), `resultado de ${agente}`).toBeGreaterThan(firmas.indexOf(`agente.inicio ${agente}`));
      }
      expect(firmas.indexOf('agente.inicio lector')).toBeLessThan(firmas.indexOf('agente.inicio detective'));
      expect(firmas.indexOf('agente.resultado detective')).toBeLessThan(firmas.indexOf('agente.inicio redactor'));
      // `desde` entrega solo lo nuevo.
      expect((await leer(request, id, lista.eventos.length)).eventos).toEqual([]);

      // CS-06: un solo instante. Con FOLLOWUP_SECONDS el aviso va adelantado y lo dice.
      const aviso = s.aviso!;
      expect(aviso).toMatchObject({ adelantado: true, para: PERSONA.correo });
      expect(aviso.segundosAdelanto).toBeGreaterThan(0);
      expect(aviso.asunto).toMatch(/^Cine Demo te cobra \$149\.00 el /);
      expect(Date.parse(aviso.instanteReal)).toBeGreaterThan(Date.parse(aviso.instante));
      const faltan = segundosParaElAviso(lista);
      expect(faltan).toBeLessThanOrEqual(aviso.segundosAdelanto!);

      // Antes del instante sigue `vigilando`; al llegar, la lectura pasa sola a `toca_decidir`.
      if (faltan > 2) expect((await leer(request, id)).suscripcion.estado).toBe('vigilando');
      const toca = await hasta(request, id, ['toca_decidir'], faltan + 15);
      expect(Date.parse(toca.ahora)).toBeGreaterThanOrEqual(Date.parse(aviso.instante));
      expect(toca.suscripcion.aviso!.instante, 'el instante no cambia').toBe(aviso.instante);
      expect(toca.suscripcion.decision, 'CS-09: nada sale antes de «Cancelar»').toBeNull();

      // CS-10: «Cancelar» dos veces a la vez. Cada respuesta es 200 o 409 ENVIO_EN_CURSO; nunca dos envíos.
      const respuestas = await Promise.all([decidir(request, id, 'cancelar'), decidir(request, id, 'cancelar')]);
      const buenas: DecidirRespuesta[] = [];
      for (const r of respuestas) {
        expect([200, 409], await r.text()).toContain(r.status());
        expect(await r.text()).not.toContain(BUZON_DEMO);
        if (r.status() === 200) buenas.push(DecidirRespuesta.parse(await r.json()));
        else expect(await codigoDe(r)).toBe('ENVIO_EN_CURSO');
      }
      expect(buenas.length).toBeGreaterThanOrEqual(1);

      const enviada = (await hasta(request, id, ['solicitud_enviada'], 20)).suscripcion;
      expect(enviada.decision).toMatchObject({
        opcion: 'cancelar', para: 'buzon-de-prueba@example.invalid', asunto: 'Solicitud de cancelación de mi suscripción a Cine Demo',
        correo: { estado: 'hecho', clave: `cancelacion:${id}` },
      });
      for (const b of buenas) expect(b.suscripcion.decision).toEqual(enviada.decision);

      // Repetir «Cancelar» devuelve lo mismo: no hay segundo envío.
      const otra = await decidir(request, id, 'cancelar');
      expect(otra.status()).toBe(200);
      expect(DecidirRespuesta.parse(await otra.json()).suscripcion.decision).toEqual(enviada.decision);

      // CS-11: la opción contraria se rechaza.
      const contraria = await decidir(request, id, 'mantener');
      expect(contraria.status()).toBe(409);
      expect(await codigoDe(contraria)).toBe('DECISION_YA_TOMADA');
      expect((await leer(request, id)).suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: enviada.decision });
    });

    test('«Mantener» desde vigilando cierra el registro sin enviar nada y rechaza «Cancelar» después', async ({ request }) => {
      const { suscripcion } = await registrada(request);
      const id = suscripcion.id;

      const r = await decidir(request, id, 'mantener');
      expect(r.status(), await r.text()).toBe(200);
      const { suscripcion: mantenida } = DecidirRespuesta.parse(await r.json());
      expect(mantenida).toMatchObject({ estado: 'mantenida', decision: { opcion: 'mantener', para: null, asunto: null, correo: null } });
      // CS-12: el aviso no queda vivo tras decidir.
      expect(['pendiente', 'hecho']).not.toContain(mantenida.aviso!.correo?.estado ?? 'sin correo');

      const contraria = await decidir(request, id, 'cancelar');
      expect(contraria.status()).toBe(409);
      expect(await codigoDe(contraria)).toBe('DECISION_YA_TOMADA');

      // Pasado el instante del aviso, sigue mantenida: no vuelve a «Tú decides».
      const despues = await leer(request, id);
      expect(despues.suscripcion).toMatchObject({ estado: 'mantenida', decision: mantenida.decision });
    });

    test('con la fecha del cobro escrita por la persona, la corrida usa esa fecha', async ({ request }) => {
      const id = await crear(request);
      const ahora = Date.parse((await leer(request, id)).ahora);
      // Dentro de 10 días según la fecha de México (UTC−6, sin cambio de hora).
      const fecha = new Date(ahora - 6 * 3_600_000 + 10 * 86_400_000).toISOString().slice(0, 10);

      expect((await procesar(request, id, { fechaCobroManual: fecha })).status()).toBe(202);
      const { suscripcion } = await hasta(request, id, ['vigilando']);
      expect(suscripcion.fechaCobroManual).toBe(fecha);
      expect(suscripcion.datos).toMatchObject({ fechaCobro: fecha, fechaCobroOrigen: 'persona' });
    });

    test('errores con la forma acordada: 404 en las rutas del registro y 400 al crear sin captura', async ({ request }) => {
      for (const r of [
        await request.get('/api/suscripciones/no-existe'),
        await procesar(request, 'no-existe'),
        await decidir(request, 'no-existe', 'cancelar'),
      ]) {
        expect(r.status(), r.url()).toBe(404);
        expect(await codigoDe(r)).toBe('SUSCRIPCION_NO_EXISTE');
      }

      const sinCaptura = await request.post('/api/suscripciones', { multipart: PERSONA });
      expect(sinCaptura.status()).toBe(400);
      expect(await codigoDe(sinCaptura)).toBe('DATOS_INVALIDOS');

      const id = await crear(request);
      const mala = await request.post(`/api/suscripciones/${id}/decidir`, { data: { decision: 'pausar' } });
      expect(mala.status()).toBe(400);
      expect(await codigoDe(mala)).toBe('DATOS_INVALIDOS');
    });

    test('CS-15: crear suscripciones no gasta el límite de reclamos', async ({ request }) => {
      await crear(request);
      const reclamo = await request.post('/api/casos', {
        multipart: {
          nombre: PERSONA.nombre, correo: PERSONA.correo, pais: 'MX',
          relato: readFileSync('demo/mx/relato.txt', 'utf8').trim(),
          boleta: { name: 'ticket.png', mimeType: 'image/png', buffer: readFileSync('demo/mx/ticket-coppel.png') },
        },
      });
      expect(reclamo.status(), await reclamo.text()).toBe(201);
    });
  });

  // ------------------------------------------------------------------
  // En el navegador
  // ------------------------------------------------------------------
  test.describe('Navegador · 390 px', () => {
    test.skip(!CORRE_NAVEGADOR, 'Se corre con SUSCRIPCIONES=1 y E2E_SUSCRIPCIONES=1');
    test.beforeEach(({ page }) => {
      expect(page.viewportSize()?.width).toBe(390);
    });

    // `next dev` compila cada ruta la primera vez que se pide. Sin esto, la primera lectura de
    // `/api/suscripciones/:id` (y luego `/decidir`) carga varios segundos de compilación dentro de una
    // aserción de 5 s: la página se queda en «Abriendo tu registro…» y la prueba vence sin que el
    // producto falle. Se piden una vez con un id que no existe: responden 4xx y no cambian nada.
    test.beforeAll(async ({ request }) => {
      test.setTimeout(180_000);
      const ID_INEXISTENTE = 'sus_calentar_rutas';
      await request.get('/suscripcion');
      await request.get(`/suscripcion/${ID_INEXISTENTE}`);
      await request.get(`/api/suscripciones/${ID_INEXISTENTE}?desde=0`);
      await request.post(`/api/suscripciones/${ID_INEXISTENTE}/procesar`, { data: {} });
      await request.post(`/api/suscripciones/${ID_INEXISTENTE}/decidir`, { data: {} });
    });

    const botonPrincipal = (page: Page) => page.getByRole('button', { name: 'Avísame a tiempo' });

    function registrarPeticiones(page: Page, sufijo: string): Request[] {
      const vistas: Request[] = [];
      page.on('request', r => {
        if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith(sufijo)) vistas.push(r);
      });
      return vistas;
    }

    async function sinDesbordeHorizontal(page: Page): Promise<void> {
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(ancho, 'la página no se desborda a lo ancho en 390 px').toBeLessThanOrEqual(390);
    }

    /** Llena el registro y toca «Avísame a tiempo». Devuelve el id. */
    async function registrar(page: Page): Promise<string> {
      await page.goto('/suscripcion');
      await expect(page.getByRole('heading', { name: '¿Prueba gratis? Te avisamos antes de que te cobren.' })).toBeVisible();
      await expect(botonPrincipal(page)).toBeDisabled();
      await expect(page.getByText(/^Te falta: /)).toBeVisible();

      const selector = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /Subir captura/ }).click();
      await (await selector).setFiles(RUTA_CAPTURA);
      await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
      await page.getByLabel('Tu correo').fill(PERSONA.correo);
      await expect(botonPrincipal(page)).toBeEnabled();
      await sinDesbordeHorizontal(page);

      await botonPrincipal(page).click();
      await page.waitForURL(/\/suscripcion\/[^/]+$/);
      const id = new URL(page.url()).pathname.split('/').filter(Boolean).at(-1);
      if (!id) throw new Error(`No hay id en ${page.url()}`);
      return id;
    }

    test('registrar → tablero → vigilando con tiempo adelantado → la página cambia sola → Cancelar con doble toque → solicitud enviada', async ({ page }) => {
      const llamadasProcesar = registrarPeticiones(page, '/procesar');
      const llamadasDecidir = registrarPeticiones(page, '/decidir');
      let navegaciones = 0;
      page.on('framenavigated', f => { if (f === page.mainFrame()) navegaciones++; });

      const id = await registrar(page);

      // --- El equipo trabaja ---
      await expect(page.getByRole('heading', { name: 'Tu equipo está trabajando' })).toBeVisible();
      // En celular la barra dice solo el paso actual; los cuatro nombres siguen en la lista accesible.
      for (const paso of ['Registrar', 'El equipo trabaja', 'Te avisamos', 'Tú decides']) {
        await expect(page.getByRole('list', { name: 'Pasos de tu registro' })).toContainText(paso);
      }
      await expect(page.getByText('Paso 2 de 4 · El equipo trabaja')).toBeVisible();
      for (const agente of ['Lector', 'Detective', 'Redactor', 'Revisor']) {
        await expect(page.getByText(agente).first()).toBeVisible({ timeout: 30_000 });
      }
      await expect(page.getByText('Servicio de demostración').first()).toBeVisible({ timeout: 30_000 });
      await sinDesbordeHorizontal(page);

      // --- Vigilando, con el rótulo de tiempo adelantado ---
      await expect(page.getByRole('heading', { name: /^Listo\. Te avisamos el .+\.$/ })).toBeVisible({ timeout: 60_000 });
      const vigilando = await leer(page.request, id);
      expect(vigilando.suscripcion).toMatchObject({ estado: 'vigilando', corridas: 1, decision: null });
      const aviso = vigilando.suscripcion.aviso!;
      expect(aviso.adelantado).toBe(true);
      await expect(page.getByText(`Tiempo adelantado para demo: ${aviso.segundosAdelanto} segundos.`)).toBeVisible();
      await expect(page.getByText(/En la vida real: el .+, un día antes del cobro\./)).toBeVisible();
      await expect(page.getByText('Cine Demo').first()).toBeVisible();
      await expect(page.getByText('$149.00').first()).toBeVisible();
      await expect(page.getByText('El aviso se envía al buzón de prueba.')).toBeVisible();
      expect(llamadasProcesar, 'la página llamó una sola vez a procesar').toHaveLength(1);
      expect(llamadasDecidir, 'CS-09: nada se decide solo').toHaveLength(0);
      await sinDesbordeHorizontal(page);

      // --- CS-07: la página cambia sola, sin recargar ni tocar nada ---
      const navegacionesAntes = navegaciones;
      await page.evaluate(() => { (window as unknown as { marcaSinRecarga?: boolean }).marcaSinRecarga = true; });
      const titulo = page.getByRole('heading', { name: /Cine Demo te cobra \$149\.00\.$/ });
      await expect(titulo, 'pasa sola a «Tú decides»').toBeVisible({ timeout: (segundosParaElAviso(vigilando) + 20) * 1000 });
      expect(await page.evaluate(() => (window as unknown as { marcaSinRecarga?: boolean }).marcaSinRecarga), 'la página no se recargó').toBe(true);
      expect(navegaciones, 'sin navegaciones').toBe(navegacionesAntes);
      expect((await leer(page.request, id)).suscripcion.estado).toBe('toca_decidir');

      await expect(page.getByText(`Tiempo adelantado para demo: ${aviso.segundosAdelanto} segundos.`)).toBeVisible();
      await expect(page.getByText('¿Qué hacemos con tu suscripción?')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Mantener', exact: true })).toBeVisible();
      await expect(page.getByText('Si cancelas, enviamos tu solicitud y te mostramos dónde terminar la cancelación en tu cuenta.')).toBeVisible();
      await expect(page.getByText(/Modo demostración:/)).toBeVisible();
      await expect(page.getByText(/la solicitud se envía a un buzón de prueba, no al servicio\./)).toBeVisible();
      await sinDesbordeHorizontal(page);

      // --- CS-10: «Cancelar» con doble toque ---
      await page.getByRole('button', { name: 'Cancelar', exact: true }).dblclick();
      await expect(page.getByRole('heading', { name: 'Solicitud enviada. Falta cancelar en tu cuenta.' })).toBeVisible({ timeout: 20_000 });
      expect(llamadasDecidir, 'el segundo toque no vuelve a llamar a la API').toHaveLength(1);
      expect((await llamadasDecidir[0]?.response())?.status()).toBe(200);

      const enviada = (await leer(page.request, id)).suscripcion;
      expect(enviada).toMatchObject({
        estado: 'solicitud_enviada',
        decision: { opcion: 'cancelar', para: 'buzon-de-prueba@example.invalid', correo: { estado: 'hecho', clave: `cancelacion:${id}` } },
      });

      // --- Solicitud enviada ---
      await expect(page.getByText('Nosotros no entramos a tu cuenta. Termina la cancelación aquí:')).toBeVisible();
      const irACancelar = page.getByRole('link', { name: 'Ir a cancelar' });
      await expect(irACancelar).toHaveAttribute('href', enviada.canal!.urlCancelacion!);
      await expect(irACancelar).toHaveAttribute('target', '_blank');
      await expect(page.getByText(/Servicio de demostración: esta página de ayuda la publicamos nosotros\./)).toBeVisible();
      for (const paso of enviada.canal!.pasos) await expect(page.getByText(paso).first()).toBeVisible();
      expect(await (await page.request.get(`/api/suscripciones/${id}`)).text()).not.toContain(BUZON_DEMO);
      await expect(page.getByText('Para: El buzón de prueba', { exact: true })).toBeVisible();
      await expect(page.locator('body')).not.toContainText(BUZON_DEMO);
      await expect(page.locator('body')).not.toContainText('buzon-de-prueba@example.invalid');
      await expect(page.getByText('Solicitud de cancelación de mi suscripción a Cine Demo').first()).toBeVisible();
      await expect(page.getByText(enviada.solicitud!.parrafoSolicitud).first()).toBeVisible();
      await expect(page.getByRole('link', { name: /¿Te cobraron igual\? Haz un reclamo/ })).toHaveAttribute('href', '/');
      // Nunca se afirma que la suscripción quedó cancelada.
      await expect(page.getByText(/suscripción (fue )?cancelada|cancelamos tu suscripción/i)).toHaveCount(0);
      await sinDesbordeHorizontal(page);

      // Al recargar, el registro sigue en la misma pantalla.
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Solicitud enviada. Falta cancelar en tu cuenta.' })).toBeVisible();
      expect(llamadasDecidir).toHaveLength(1);
    });

    test('«Decidir ahora» y «Mantener» cierran el registro sin enviar nada', async ({ page }) => {
      const llamadasDecidir = registrarPeticiones(page, '/decidir');
      const id = await registrar(page);

      await expect(page.getByRole('heading', { name: /^Listo\. Te avisamos el .+\.$/ })).toBeVisible({ timeout: 60_000 });
      await page.getByRole('button', { name: 'Decidir ahora' }).click();
      await expect(page.getByRole('heading', { name: /Cine Demo te cobra \$149\.00\.$/ })).toBeVisible();

      await page.getByRole('button', { name: 'Mantener', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Hecho. Mantienes Cine Demo.' })).toBeVisible({ timeout: 20_000 });
      expect(llamadasDecidir).toHaveLength(1);

      const { suscripcion } = await leer(page.request, id);
      expect(suscripcion).toMatchObject({ estado: 'mantenida', decision: { opcion: 'mantener', para: null, correo: null } });
      await expect(page.getByText(/Cine Demo te cobra \$149\.00 el /)).toBeVisible();
      await sinDesbordeHorizontal(page);
    });

    test('un registro que no existe ofrece registrar una', async ({ page }) => {
      await page.goto('/suscripcion/no-existe');
      await expect(page.getByText('No encontramos esta suscripción.')).toBeVisible();
      await expect(page.getByRole('link', { name: /Registrar una/ })).toBeVisible();
      // QA del 12-12, C3: estado neutro, no el chip rojo «Con un problema».
      const chip = page.getByRole('main').locator('.rl-chip');
      await expect(chip).toHaveText('No encontrada');
      await expect(chip).toHaveClass(/rl-chip--idle/);
      await expect(page.getByText('Con un problema')).toHaveCount(0);
    });
  });
});
