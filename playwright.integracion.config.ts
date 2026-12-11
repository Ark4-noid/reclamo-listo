import { defineConfig, devices } from '@playwright/test';

const port = process.env.E2E_INTEGRACION_PORT ?? '3211';

export default defineConfig({
  testDir: './tests/e2e-integracion',
  globalSetup: './tests/e2e-integracion/calentar.ts',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
    permissions: ['microphone'],
  },
  projects: [
    { name: '375-light', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, colorScheme: 'light' } },
    { name: '375-dark', testMatch: /accesibilidad/, use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, colorScheme: 'dark' } },
    { name: '1280-light', testMatch: /accesibilidad/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, colorScheme: 'light' } },
    { name: '1280-dark', testMatch: /accesibilidad/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, colorScheme: 'dark' } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next dev -p ${port}`,
    url: `http://localhost:${port}/icono.svg`,
    timeout: 300_000,
    reuseExistingServer: process.env.E2E_REUSE === '1',
    env: {
      USE_FAKES: '1', ENTRADA_UNICA: '1', SUSCRIPCIONES: '1',
      PLAZOS: '0', VUELOS: '0', COBROS: '0', MAINTENANCE: '0', PAISES_HABILITADOS: 'MX',
      DEMO_INBOX: 'tienda-demo@example.com', ALLOWED_RECIPIENTS: 'mariana@example.com',
      FOLLOWUP_SECONDS: '3600',
    },
  },
});
