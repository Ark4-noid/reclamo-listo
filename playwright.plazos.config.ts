import { defineConfig, devices } from '@playwright/test';

// Corte C7 · «Tus plazos» con la bandera PLAZOS encendida. Va aparte de playwright.config.ts para que
// la suite existente siga corriendo con todas las banderas apagadas (EV-71: «todo como hoy»).
// Uso: npx playwright test -c playwright.plazos.config.ts
const puerto = process.env.E2E_PORT_PLAZOS ?? '3101';

export default defineConfig({
  testDir: './tests/e2e-plazos',
  timeout: 120_000,
  retries: 0,
  workers: 1,
  // Máquina cargada y servidor de desarrollo: cada ruta compila la primera vez que se abre.
  expect: { timeout: 30_000 },
  use: {
    baseURL: `http://localhost:${puerto}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'telefono', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: `npx next dev -p ${puerto}`,
    url: `http://localhost:${puerto}`,
    reuseExistingServer: process.env.E2E_REUSE === '1',
    timeout: 240_000,
    env: {
      USE_FAKES: '1',
      PLAZOS: '1',
      ENTRADA_UNICA: '1',
      // Secreto ficticio de prueba (32+ caracteres): solo protege la tarea de avisos en este servidor local.
      CRON_SECRET: 'secreto-de-prueba-c7-no-es-real-0000',
      DEMO_INBOX: 'tienda-demo@example.com',
      FOLLOWUP_SECONDS: '15',
      ALLOWED_RECIPIENTS: 'mariana@example.com',
    },
  },
});
