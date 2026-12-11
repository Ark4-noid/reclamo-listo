import { defineConfig, devices } from '@playwright/test';

// Solo configuración: las pruebas de punta a punta las escribe el paquete 4 en tests/e2e.
// Puerto propio para no chocar con otro servidor de desarrollo (por ejemplo, otro worktree en el 3000).
const puerto = process.env.E2E_PORT ?? '3100';

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e-integracion/calentar.ts',
  workers: 1,
  timeout: 90_000,
  retries: 0,
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'telefono', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next dev -p ${puerto}`,
    url: `http://localhost:${puerto}/icono.svg`,
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 300_000,
    env: {
      USE_FAKES: '1',
      DEMO_INBOX: 'tienda-demo@example.com',
      FOLLOWUP_SECONDS: '15',
      ALLOWED_RECIPIENTS: 'mariana@example.com',
      // Valor de prueba, no es un secreto: enciende «Envíame mis enlaces» (C5, 10 R9).
      CORREO_PEPPER: 'e2e-pepper-de-prueba-no-es-un-secreto-0123',
    },
  },
});
