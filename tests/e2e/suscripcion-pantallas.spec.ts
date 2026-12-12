// Corte C4b · pantallas de «Cancela a tiempo» con la marca nueva, a 375 y 1280 px, en claro y en oscuro.
// Escenarios: EV-20, EV-21 (dos columnas), EV-24 y axe de docs/spec/v2/02-ui-responsiva.md, y la parte de
// interfaz de EV-115 y EV-116 (R7, docs/spec/v2/10-cambios-de-revision.md).
//
// Cada estado se sirve con un doble de la API (`page.route`): así se ven todas las pantallas sin esperar
// corridas ni relojes, y el estado `preparada` y `POST /contacto` (ruta del corte C2a) se prueban antes de
// que la ruta exista en el servidor. Se corre con: USE_FAKES=1 SUSCRIPCIONES=1 npm run e2e -- suscripcion-pantallas
// Con CAPTURAS=1 guarda las capturas en test-results/capturas/v2-c4b.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { EventoCaso, Suscripcion } from '@/contracts';
import {
  eventosSuscripcionEjemplo, suscripcionEjemplo, suscripcionEjemploEnviada, suscripcionEjemploError,
  suscripcionEjemploMantenida, suscripcionEjemploPreparada, suscripcionEjemploTocaDecidir,
} from '@/fakes';
import { carpetaCapturas } from '../apoyo/capturas';

const BANDERA = process.env.SUSCRIPCIONES === '1' || process.env.SUSCRIPCIONES === 'true';
const CAPTURAS = process.env.CAPTURAS === '1';

type Esquema = 'light' | 'dark';
const ESQUEMAS: readonly Esquema[] = ['light', 'dark'];
const ANCHOS = [375, 1280] as const;
const NOMBRE_ESQUEMA: Record<Esquema, string> = { light: 'claro', dark: 'oscuro' };

const ID = 'sus_c4b_000001';
const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
const CLAVE_PERSONA = 'reclamo-listo:persona';
/** Una semana antes del cobro (19-12-2026), a media mañana de México. */
const AHORA_REGISTRO = '2026-12-12T16:00:00.000Z';
/** El día del aviso, ya pasado el instante: «Mañana Cine Demo te cobra…». */
const AHORA_AVISO = '2026-12-18T15:10:00.000Z';

/** Lo que deja la entrada única (R7): equipo terminado, sin persona y sin aviso. */
const preparada = (): Suscripcion => suscripcionEjemploPreparada({ id: ID });

const eventos = (): EventoCaso[] =>
  eventosSuscripcionEjemplo().slice(0, 9).map((e, i) => ({ ...e, seq: i + 1, ts: AHORA_REGISTRO, runId: 'run_ejemplo' }) as EventoCaso);

type Pantalla = { nombre: string; registro: () => Suscripcion; ahora: string; eventos?: () => EventoCaso[]; titulo: RegExp };

const PANTALLAS: readonly Pantalla[] = [
  {
    nombre: 'equipo', ahora: AHORA_REGISTRO, eventos,
    registro: () => suscripcionEjemplo({ id: ID, estado: 'procesando', datos: null, canal: null, solicitud: null, aviso: null }),
    titulo: /^Tu equipo está trabajando$/,
  },
  { nombre: 'preparada', ahora: AHORA_REGISTRO, registro: preparada, titulo: /^Ya leímos tu captura\. ¿A quién le avisamos\?$/ },
  { nombre: 'vigilando', ahora: AHORA_REGISTRO, registro: () => suscripcionEjemplo({ id: ID }), titulo: /^Listo\. Te avisamos el 18 de diciembre\.$/ },
  { nombre: 'decidir', ahora: AHORA_AVISO, registro: () => suscripcionEjemploTocaDecidir({ id: ID }), titulo: /^Mañana Cine Demo te cobra \$149\.00\.$/ },
  { nombre: 'cancelada', ahora: AHORA_AVISO, registro: () => suscripcionEjemploEnviada({ id: ID }), titulo: /^Solicitud enviada\. Falta cancelar en tu cuenta\.$/ },
  { nombre: 'mantenida', ahora: AHORA_AVISO, registro: () => suscripcionEjemploMantenida({ id: ID }), titulo: /^Hecho\. Mantienes Cine Demo\.$/ },
  { nombre: 'falta-fecha', ahora: AHORA_REGISTRO, registro: () => suscripcionEjemploError('FALTA_FECHA_COBRO', { id: ID }), titulo: /^¿Qué día te cobran\?$/ },
  { nombre: 'error', ahora: AHORA_REGISTRO, registro: () => suscripcionEjemploError('CAPTURA_ILEGIBLE', { id: ID }), titulo: /^No pudimos dejar listo tu aviso$/ },
];

/** Doble de la API del registro. Devuelve los cuerpos de `POST /contacto` que recibió. */
async function servir(page: Page, inicial: Suscripcion, ahora: string, lista: EventoCaso[] = []): Promise<{ contactos: unknown[] }> {
  let registro = inicial;
  const contactos: unknown[] = [];
  await page.route(`**/api/suscripciones/${ID}**`, async (route: Route) => {
    const req = route.request();
    const ruta = new URL(req.url()).pathname;
    if (req.method() === 'GET') {
      const desde = Number(new URL(req.url()).searchParams.get('desde') ?? '0');
      await route.fulfill({ json: { suscripcion: registro, eventos: lista.filter(e => e.seq > desde), ahora } });
      return;
    }
    if (req.method() === 'POST' && ruta.endsWith('/contacto')) {
      const cuerpo = req.postDataJSON() as { nombre: string; correo: string };
      contactos.push(cuerpo);
      const base = suscripcionEjemplo({ id: ID });
      registro = { ...registro, estado: 'vigilando', persona: cuerpo, aviso: { ...base.aviso!, para: cuerpo.correo } };
      await route.fulfill({ json: { suscripcion: registro } });
      return;
    }
    // procesar y decidir no se usan aquí: se responde sin cambiar nada.
    await route.fulfill({ status: 200, json: { runId: registro.runId ?? 'run_ejemplo', suscripcion: registro, pasos: [] } });
  });
  return { contactos };
}

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, 'EV-20: sin scroll horizontal').toBeLessThanOrEqual(clientWidth);
}

/** EV-24: controles de la pantalla más chicos que 44 × 44 px. */
async function controlesChicos(page: Page): Promise<string[]> {
  return page.locator('main').evaluateAll(raices =>
    raices.flatMap(raiz =>
      Array.from(raiz.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select, summary'))
        .filter(el => el.offsetParent !== null && !el.classList.contains('sr-only'))
        .map(el => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 44 || r.height < 44)
        .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.width)}×${Math.round(r.height)}`),
    ),
  );
}

async function sinInfraccionesSerias(page: Page, donde: string): Promise<void> {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serias = r.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} · ${n.target.join(' ')}: ${n.failureSummary ?? ''}`));
  expect(serias, `axe sin infracciones serias en ${donde}`).toEqual([]);
}

/** El botón flotante de `next dev` no es parte de la página: fuera de las capturas. */
async function ocultarIndicadorDesarrollo(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
}

/** Abre las secciones plegadas para que axe y la captura vean todo. */
async function abrirPlegados(page: Page): Promise<void> {
  await page.locator('main details:not([open]) > summary').evaluateAll(resumenes => {
    for (const s of resumenes) (s.parentElement as HTMLDetailsElement).open = true;
  });
}

test.describe('Suscripción · C4b · pantallas con la marca', () => {
  test.skip(!BANDERA, 'Se corre con SUSCRIPCIONES=1');

  for (const ancho of ANCHOS) {
    test.describe(`${ancho} px`, () => {
      test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 900 } });

      for (const p of PANTALLAS) {
        for (const esquema of ESQUEMAS) {
          test(`${p.nombre} · ${NOMBRE_ESQUEMA[esquema]}`, async ({ page }) => {
            await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' });
            await servir(page, p.registro(), p.ahora, p.eventos?.() ?? []);
            await page.goto(`/suscripcion/${ID}`);
            await expect(page.getByRole('heading', { level: 1, name: p.titulo })).toBeVisible();

            // Marco común: símbolo con campana, «Mis casos» y el pie con la nota del buzón de prueba.
            await expect(page.locator('header svg[data-glifo="campana"]:visible').first()).toBeVisible();
            await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mis casos' })).toBeVisible();
            await expect(page.getByText('Versión de demostración: los correos van a un buzón de prueba, no a las empresas.')).toBeVisible();
            await expect(page.getByText(/^Tu suscripción a Cine Demo$|^Tu suscripción$/).first()).toBeVisible();

            await sinDesbordeHorizontal(page);
            await abrirPlegados(page);
            await sinDesbordeHorizontal(page);
            expect(await controlesChicos(page), 'EV-24: áreas táctiles de 44 px').toEqual([]);
            await sinInfraccionesSerias(page, `${p.nombre} a ${ancho} px en ${esquema}`);

            if (CAPTURAS) {
              await ocultarIndicadorDesarrollo(page);
              await page.screenshot({
                path: `${carpetaCapturas('v2-c4b')}/${p.nombre}-${ancho}-${NOMBRE_ESQUEMA[esquema]}.jpg`,
                fullPage: true, type: 'jpeg', quality: 70, animations: 'disabled',
              });
            }
          });
        }
      }
    });
  }

  test.describe('1280 px · dos columnas 7/5', () => {
    test.use({ viewport: { width: 1280, height: 900 } });

    for (const p of PANTALLAS.filter(x => ['preparada', 'vigilando', 'decidir', 'cancelada'].includes(x.nombre))) {
      test(`${p.nombre}: lo principal a la izquierda y el panel a la derecha, a la vista sin scroll`, async ({ page }) => {
        await servir(page, p.registro(), p.ahora);
        await page.goto(`/suscripcion/${ID}`);
        const titulo = page.getByRole('heading', { level: 1, name: p.titulo });
        await expect(titulo).toBeVisible();
        const columnas = await titulo.evaluate(h1 => {
          let el: Element | null = h1;
          while (el && getComputedStyle(el).gridTemplateColumns.split(' ').length !== 2) el = el.parentElement;
          return el ? Array.from(el.children).map(c => c.getBoundingClientRect()).map(r => ({ x: r.x, y: r.y, w: r.width })) : [];
        });
        expect(columnas).toHaveLength(2);
        const [izq, der] = columnas;
        expect(der!.x, 'el panel va a la derecha').toBeGreaterThan(izq!.x + izq!.w - 1);
        expect(izq!.w / der!.w).toBeGreaterThan(1.25);
        expect(der!.y, 'el panel está arriba, a la vista').toBeLessThan(400);
      });
    }
  });

  test.describe('Tú decides', () => {
    for (const ancho of ANCHOS) {
      test(`«Cancelar» y «Mantener» tienen el mismo peso visual a ${ancho} px`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: 900 });
        await servir(page, suscripcionEjemploTocaDecidir({ id: ID }), AHORA_AVISO);
        await page.goto(`/suscripcion/${ID}`);
        const estilo = (nombre: string) => page.getByRole('button', { name: nombre, exact: true }).evaluate(el => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return { fondo: s.backgroundColor, borde: s.borderTopColor, grosor: s.borderTopWidth, letra: s.fontWeight, tam: s.fontSize, alto: Math.round(r.height), ancho: Math.round(r.width) };
        });
        const cancelar = await estilo('Cancelar');
        expect(cancelar.alto).toBeGreaterThanOrEqual(52);
        expect(await estilo('Mantener')).toEqual(cancelar);
        await expect(page.getByText('Nosotros no entramos a tu cuenta.', { exact: false })).toBeVisible();
        await expect(page.getByText(/la solicitud se envía a un buzón de prueba, no al servicio\./)).toBeVisible();
      });
    }
  });

  test.describe('R7 · preparada y «Avísame aquí»', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('EV-115: primera visita, sin datos recordados: pide nombre y correo y «Decidir ahora» lleva al formulario', async ({ page }) => {
      const { contactos } = await servir(page, preparada(), AHORA_REGISTRO);
      await page.goto(`/suscripcion/${ID}`);
      await expect(page.getByRole('heading', { level: 1, name: /^Ya leímos tu captura\. ¿A quién le avisamos\?$/ })).toBeVisible();
      await expect(page.getByText('Te toca a ti').first()).toBeVisible();
      // R7: sin contacto no hay aviso, y la pantalla no lo sugiere.
      await expect(page.getByText('Todavía no hay ningún aviso programado', { exact: false })).toBeVisible();
      await expect(page.getByText(/Te avisamos el|18 de diciembre|Decides desde el correo/)).toHaveCount(0);

      const nombre = page.getByLabel('Tu nombre');
      const correo = page.getByLabel('¿A qué correo te avisamos?');
      await expect(nombre).toHaveValue('');
      await expect(correo).toHaveValue('');
      await expect(page.getByText('Hasta que toques el botón, no hay aviso programado.')).toBeVisible();
      await expect(page.getByText('Recordados de tu caso anterior.', { exact: false })).toHaveCount(0);

      // «Decidir ahora» exige contacto: enfoca el formulario y no decide nada.
      await page.getByRole('button', { name: 'Decidir ahora' }).click();
      await expect(nombre).toBeFocused();
      await expect(page.getByText('Para decidir, primero dinos a quién avisamos.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toHaveCount(0);

      // Enviar vacío marca los dos campos y no llama a la API.
      await page.getByRole('button', { name: 'Avísame aquí' }).click();
      await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
      await expect(page.getByText('Escribe tu correo.')).toBeVisible();
      await expect(nombre).toBeFocused();
      expect(contactos).toEqual([]);
    });

    test('EV-116: «Avísame aquí» con nombre y correo pasa a vigilando y recuerda los datos', async ({ page }) => {
      const { contactos } = await servir(page, preparada(), AHORA_REGISTRO);
      await page.goto(`/suscripcion/${ID}`);
      await page.getByLabel('Tu nombre').fill(PERSONA.nombre);
      await page.getByLabel('¿A qué correo te avisamos?').fill(PERSONA.correo);
      await page.getByRole('button', { name: 'Avísame aquí' }).click();

      await expect(page.getByText('El aviso se envía al buzón de prueba.')).toBeVisible();
      await expect(page.getByText('Vigilando')).toBeVisible();
      await expect(page.getByLabel('Tu nombre')).toHaveCount(0);
      expect(contactos).toEqual([PERSONA]);
      const guardada = await page.evaluate(clave => localStorage.getItem(clave), CLAVE_PERSONA);
      expect(JSON.parse(guardada ?? 'null')).toEqual(PERSONA);
      await sinDesbordeHorizontal(page);
    });

    test('con datos recordados los campos vienen llenos: un solo toque', async ({ page }) => {
      await page.addInitScript(([clave, valor]) => localStorage.setItem(clave!, valor!), [CLAVE_PERSONA, JSON.stringify(PERSONA)]);
      const { contactos } = await servir(page, preparada(), AHORA_REGISTRO);
      await page.goto(`/suscripcion/${ID}`);
      await expect(page.getByLabel('Tu nombre')).toHaveValue(PERSONA.nombre);
      await expect(page.getByLabel('¿A qué correo te avisamos?')).toHaveValue(PERSONA.correo);
      await expect(page.getByText('Recordados de tu caso anterior.', { exact: false })).toBeVisible();
      await page.getByRole('button', { name: 'Avísame aquí' }).click();
      await expect(page.getByText('El aviso se envía al buzón de prueba.')).toBeVisible();
      expect(contactos).toEqual([PERSONA]);
    });
  });

  test('el registro anterior sigue igual, con la marca: campos, «Te falta» y botón', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/suscripcion');
    await expect(page.getByRole('heading', { level: 1, name: '¿Prueba gratis? Te avisamos antes de que te cobren.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Avísame a tiempo' })).toBeDisabled();
    await expect(page.getByText(/^Te falta: /)).toBeVisible();
    await expect(page.getByLabel('Tu nombre')).toBeVisible();
    await expect(page.getByLabel('Tu correo')).toBeVisible();
    await sinDesbordeHorizontal(page);
    expect(await controlesChicos(page)).toEqual([]);
    for (const esquema of ESQUEMAS) {
      await page.emulateMedia({ colorScheme: esquema });
      await sinInfraccionesSerias(page, `/suscripcion en ${esquema}`);
      if (CAPTURAS) {
        await ocultarIndicadorDesarrollo(page);
        for (const ancho of ANCHOS) {
          await page.setViewportSize({ width: ancho, height: ancho === 375 ? 812 : 900 });
          await page.screenshot({ path: `${carpetaCapturas('v2-c4b')}/registro-${ancho}-${NOMBRE_ESQUEMA[esquema]}.jpg`, fullPage: true, type: 'jpeg', quality: 70 });
        }
        await page.setViewportSize({ width: 375, height: 812 });
      }
    }
  });
});
