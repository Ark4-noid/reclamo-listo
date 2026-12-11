import { defineConfig, devices } from '@playwright/test';

// Vuelos México (corte C8) con VUELOS=1 y la entrada única encendida. Va en su propia configuración porque las
// banderas se leen del entorno del servidor: las demás pruebas siguen con VUELOS apagada.
// Correr: npm run e2e:vuelos (un solo worker: la máquina de integración es compartida).
const puerto = process.env.E2E_VUELOS_PORT ?? '3108';

export default defineConfig({
  testDir: './tests/e2e-vuelos',
  timeout: 180_000,
  retries: 1, // un vencimiento por tiempo se repite una vez antes de darlo por fallido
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
      FOLLOWUP_SECONDS: '15',
      ALLOWED_RECIPIENTS: 'persona.demo@example.com',
      ENTRADA_UNICA: '1',
      VUELOS: '1',
    },
  },
});
