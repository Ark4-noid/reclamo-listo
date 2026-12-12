import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CasoConEventos, SuscripcionConEventos } from '@/contracts';
import { casoEjemploEnviado, crearContenedorFalso, suscripcionEjemploEnviada } from '@/fakes';
import { reiniciarEnv } from '@/lib/env';
import { reiniciarContenedor } from '@/lib/container';
import { json, manejar } from '@/lib/http';
import { GET as caseData } from '@/app/api/casos/[id]/route';
import { GET as subscriptionData } from '@/app/api/suscripciones/[id]/route';
import { GET as publicCase } from '@/app/api/publico/casos/[id]/route';
import { GET as publicSubscription } from '@/app/api/publico/suscripciones/[id]/route';

const inbox = 'private+audit@example.test';
const placeholder = 'buzon-de-prueba@example.invalid';
const now = new Date('2026-12-12T15:00:00.000Z');

beforeEach(() => {
  vi.stubEnv('USE_FAKES', '1');
  vi.stubEnv('SUSCRIPCIONES', '1');
  vi.stubEnv('DEMO_INBOX', inbox);
  reiniciarEnv();
});

afterEach(() => {
  reiniciarContenedor();
  reiniciarEnv();
  vi.unstubAllEnvs();
});

it('keeps transport enums and shapes while hiding all transport email destinations and historical text', async () => {
  const data = { evento: { tipo: 'agente.mensaje', para: 'redactor' }, aviso: { para: inbox }, decision: { para: null },
    pasos: [{ texto: `Enviado a ${inbox.toUpperCase()}` }], pdfBase64: 'private-snapshot', persona: { correo: inbox } };
  const before = JSON.stringify(data);
  const response = await json(data).json();
  expect(response).toMatchObject({ evento: { tipo: 'agente.mensaje', para: 'redactor' }, aviso: { para: placeholder },
    decision: { para: null }, persona: { correo: placeholder }, pasos: [{ texto: `Enviado a ${'x'.repeat(inbox.length)}` }] });
  expect(JSON.stringify(response)).not.toContain(inbox);
  expect(response).not.toHaveProperty('pdfBase64');
  expect(JSON.stringify(data)).toBe(before);
});

it('case and subscription GETs and public summaries hide the synthetic inbox without changing stored records', async () => {
  const caso = casoEjemploEnviado();
  caso.envio!.para = inbox;
  const subscription = suscripcionEjemploEnviada();
  subscription.decision!.para = inbox;
  subscription.aviso!.para = inbox;
  const container = crearContenedorFalso({ correoSilencioso: true, ahora: () => now });
  container.servicios.casos.leer = async () => caso;
  container.servicios.casos.leerEventos = async () => [];
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = { ...container,
    suscripciones: { servicios: { suscripciones: { leer: async () => subscription, leerEventos: async () => [] }, ahora: () => now } } };
  const caseParams = { params: Promise.resolve({ id: caso.id }) };
  const subscriptionParams = { params: Promise.resolve({ id: subscription.id }) };
  const request = new Request('http://localhost:3000/api/data');
  const caseResponse = await caseData(request, caseParams);
  const caseText = await caseResponse.text();
  expect(caseResponse.status).toBe(200);
  expect(caseText).not.toContain(inbox);
  expect(CasoConEventos.parse(JSON.parse(caseText)).caso.envio!.para).toBe(placeholder);
  const subscriptionResponse = await subscriptionData(request, subscriptionParams);
  const subscriptionText = await subscriptionResponse.text();
  expect(subscriptionResponse.status).toBe(200);
  expect(subscriptionText).not.toContain(inbox);
  expect(SuscripcionConEventos.parse(JSON.parse(subscriptionText)).suscripcion.aviso!.para).toBe(placeholder);
  for (const response of [await publicCase(request, caseParams), await publicSubscription(request, subscriptionParams)]) {
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain(inbox);
  }
  expect(caso.envio!.para).toBe(inbox);
  expect(subscription.decision!.para).toBe(inbox);
  expect(subscription.aviso!.para).toBe(inbox);
});

it('unexpected errors never return the transport inbox to the caller', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    const response = await manejar({}, async () => { throw new Error(`Provider rejected ${inbox}`); });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain(inbox);
  } finally {
    log.mockRestore();
  }
});

it('preserves valid overlapping email addresses as whole email values', async () => {
  const caso = casoEjemploEnviado();
  caso.persona!.correo = `x${inbox}`;
  const original = CasoConEventos.parse({ caso, eventos: [], ahora: now.toISOString(), seguimientoPrevisto: null });
  const response = await json(original).json();
  expect(CasoConEventos.parse(response).caso.persona!.correo).toBe(placeholder);
  expect(caso.persona!.correo).toBe(`x${inbox}`);
});

it('preserves the subscription contact email schema when it overlaps the inbox', async () => {
  const suscripcion = suscripcionEjemploEnviada();
  suscripcion.solicitud!.correoContacto = `x${inbox}`;
  const original = SuscripcionConEventos.parse({ suscripcion, eventos: [], ahora: now.toISOString() });
  const response = await json(original).json();
  expect(SuscripcionConEventos.parse(response).suscripcion.solicitud!.correoContacto).toBe(placeholder);
});

it('does not expand bounded text when the configured inbox is short', async () => {
  vi.stubEnv('DEMO_INBOX', 'a@b.co');
  const caso = casoEjemploEnviado();
  caso.persona!.nombre = `a@b.co${'x'.repeat(74)}`;
  const original = CasoConEventos.parse({ caso, eventos: [], ahora: now.toISOString(), seguimientoPrevisto: null });
  const response = await json(original).json();
  expect(CasoConEventos.parse(response).caso.persona!.nombre.length).toBe(80);
  expect(JSON.stringify(response)).not.toContain('a@b.co');
  expect(caso.persona!.nombre.length).toBe(80);
});

it('keeps URL-shaped strings valid when they contain the inbox literally', async () => {
  vi.stubEnv('DEMO_INBOX', 'a@b.co');
  const original = { enlace: 'https://a@b.co', texto: 'a@b.co' };
  const response = await json(original).json();
  expect(new URL(response.enlace).protocol).toBe('https:');
  expect(response.texto.length).toBe(original.texto.length);
  expect(JSON.stringify(response)).not.toContain('a@b.co');
});
