import { defineConfig, devices } from '@playwright/test';

// Correos con acciones (corte C6): la página /a/[token] y POST /api/acciones, con ACTION_TOKEN_SECRET y
// SUSCRIPCIONES encendidas. Va en su propia configuración porque el secreto y las banderas se leen del entorno
// del servidor: playwright.config.ts sigue probando todo sin el secreto (R9).
// Correr: npx playwright test -c playwright.acciones.config.ts
const puerto = process.env.E2E_ACCIONES_PORT ?? '3102';

/** Valor de prueba, no es un secreto: enciende los botones de correo en el servidor de pruebas. */
export const SECRETO_E2E = 'e2e-acciones-secreto-de-prueba-no-es-real-0123';

export default defineConfig({
  testDir: './tests/e2e-acciones',
  timeout: 120_000,
  retries: 1, // máquina compartida: un vencimiento por tiempo se repite una vez
  workers: 1,
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } }, testIgnore: /escritorio/ },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } }, testMatch: /escritorio/ },
  ],
  webServer: {
    command: `npx next dev -p ${puerto}`,
    url: `http://localhost:${puerto}`,
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 180_000,
    env: {
      USE_FAKES: '1',
      DEMO_INBOX: 'tienda-demo@example.com',
      FOLLOWUP_SECONDS: '600',
      ALLOWED_RECIPIENTS: 'mariana@example.com',
      SUSCRIPCIONES: '1',
      ACTION_TOKEN_SECRET: SECRETO_E2E,
    },
  },
});
