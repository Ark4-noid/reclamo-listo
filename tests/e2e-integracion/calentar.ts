import { request, type FullConfig } from '@playwright/test';

/** Compile dev routes before timing journeys; never creates a real record. */
export default async function warmRoutes(config: FullConfig): Promise<void> {
  const api = await request.newContext({ baseURL: config.projects[0]?.use.baseURL, timeout: 120_000 });
  try {
    for (const path of [
      '/', '/caso/qa-warm', '/suscripcion/qa-warm', '/mis-casos', '/como-funciona', '/privacidad',
      '/api/publico/casos/qa-warm', '/api/publico/suscripciones/qa-warm', '/api/mis-enlaces', '/api/entradas',
      '/api/entradas/qa-warm/iniciar', '/api/casos/qa-warm',
      '/api/casos/qa-warm/datos', '/api/casos/qa-warm/aprobar',
      '/api/casos/qa-warm/procesar', '/api/casos/qa-warm/seguimiento',
      '/api/casos/qa-warm/pdf', '/api/suscripciones/qa-warm',
      '/api/suscripciones/qa-warm/procesar', '/api/suscripciones/qa-warm/decidir',
      '/api/suscripciones/qa-warm/contacto',
    ]) {
      const response = await api.get(path);
      if (response.status() >= 500) throw new Error(`Warm-up ${path}: ${response.status()}`);
    }
  } finally {
    await api.dispose();
  }
}
