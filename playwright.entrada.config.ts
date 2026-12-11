import { defineConfig, devices } from '@playwright/test';

// Entrada única con ENTRADA_UNICA=1 (corte C2b). Va en su propia configuración porque las banderas se leen
// del entorno del servidor: playwright.config.ts sigue probando el inicio con la bandera apagada.
// Las rutas /api/entradas (corte C2a) se simulan en cada prueba con page.route.
// Correr: npm run e2e:entrada
const puerto = process.env.E2E_ENTRADA_PORT ?? '3101';

export default defineConfig({
  testDir: './tests/e2e-entrada',
  timeout: 90_000,
  retries: 1, // máquina compartida: un vencimiento por tiempo se repite una vez
  workers: 1,
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
    permissions: ['microphone'],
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
      FOLLOWUP_SECONDS: '15',
      ALLOWED_RECIPIENTS: 'mariana@example.com',
      ENTRADA_UNICA: '1',
      PLAZOS: '1',
      SUSCRIPCIONES: '1',
    },
  },
});
