// Apoyo de las e2e de C6: casos y suscripciones reales del servidor de pruebas (servicios falsos), y los enlaces
// del correo armados con las MISMAS funciones que usan las plantillas (`botonesSeguimiento`, `botonesSuscripcion`)
// sobre el registro leído por la API. Así la prueba recorre exactamente lo que trae el correo.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { SuscripcionConEventos, type Caso, type Suscripcion } from '@/contracts';
import { botonesSeguimiento, botonesSuscripcion, type BloqueAccion } from '@/services/acciones/botones';
import { aprobar, casoListo, leer } from '../e2e/apoyo/caso';
import { SECRETO_E2E } from '../../playwright.acciones.config';

export const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

/** Un caso enviado, con su correo de seguimiento ya armado. */
export async function casoEnviado(api: APIRequestContext, base: string): Promise<{ caso: Caso; correo: BloqueAccion }> {
  const { id } = await casoListo(api);
  expect((await aprobar(api, id)).status()).toBe(200);
  const { caso } = await leer(api, id);
  expect(caso.estado).toBe('enviado');
  const correo = botonesSeguimiento(caso, base, SECRETO_E2E);
  expect(correo).not.toBeNull();
  return { caso, correo: correo! };
}

/** Una suscripción en `vigilando`, con su aviso ya armado. */
export async function suscripcionVigilando(api: APIRequestContext, base: string): Promise<{ s: Suscripcion; correo: BloqueAccion }> {
  const r = await api.post('/api/suscripciones', {
    multipart: {
      ...PERSONA,
      captura: { name: 'bienvenida.png', mimeType: 'image/png', buffer: readFileSync('demo/suscripcion/bienvenida-cine-demo.png') },
    },
  });
  expect(r.status(), await r.text()).toBe(201);
  const { id } = (await r.json()) as { id: string };
  expect((await api.post(`/api/suscripciones/${id}/procesar`)).status()).toBeLessThan(300);
  let s: Suscripcion | null = null;
  for (let i = 0; i < 90; i += 1) {
    const lectura = SuscripcionConEventos.parse(await (await api.get(`/api/suscripciones/${id}`)).json());
    s = lectura.suscripcion;
    if (s.estado === 'vigilando' || s.estado === 'toca_decidir' || s.estado === 'error') break;
    await new Promise(res => setTimeout(res, 1000));
  }
  expect(s?.estado).toBe('vigilando');
  const correo = botonesSuscripcion(s!, base, SECRETO_E2E);
  expect(correo).not.toBeNull();
  return { s: s!, correo: correo! };
}

export async function estadoSuscripcion(api: APIRequestContext, id: string): Promise<Suscripcion> {
  return SuscripcionConEventos.parse(await (await api.get(`/api/suscripciones/${id}`)).json()).suscripcion;
}

/** axe WCAG A/AA: sin infracciones serias ni críticas. */
export async function sinInfraccionesSerias(page: Page): Promise<void> {
  // Se mide el estado final: un fundido de entrada o la transición de color al cambiar de tema dejan, por unos
  // cuadros, un contraste menor que el real. Solo se esperan las animaciones cortas: ni el parpadeo de los
  // personajes (no termina nunca) ni una cuenta regresiva (dura segundos y la pantalla cambia al terminar).
  await page.waitForFunction(() => document.getAnimations().every(a => {
    const fin = Number(a.effect?.getComputedTiming().endTime ?? 0);
    return a.playState !== 'running' || !Number.isFinite(fin) || fin > 1500;
  }));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serias = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
  expect(serias.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Ruta relativa (`/a/…`) de una URL del correo. */
export const ruta = (url: string) => new URL(url).pathname;
