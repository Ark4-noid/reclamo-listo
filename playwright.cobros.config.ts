import { defineConfig, devices } from '@playwright/test';

// Cobros (corte C9) con COBROS=1 y ENTRADA_UNICA=1, contra las rutas reales de la entrada única.
// Va en su propia configuración porque las banderas se leen del entorno del servidor.
// Correr: npm run e2e:cobros
const puerto = process.env.E2E_COBROS_PORT ?? '3109';

export default defineConfig({
  testDir: './tests/e2e-cobros',
  timeout: 120_000,
  retries: 1, // máquina compartida: un vencimiento por tiempo se repite una vez
  workers: 1,
  use: { baseURL: `http://localhost:${puerto}`, trace: 'retain-on-failure' },
  // El selector real va en proyectos propios, al final: en `next dev` una ruta sin uso un rato se descarta y su
  // recompilación puede chocar con la siguiente petición (500 de Next, no de la app). Así los recorridos de
  // aprobación corren seguidos, como antes.
  projects: [
    { name: 'celular', testIgnore: /selector\.spec/, use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
    { name: 'escritorio', testIgnore: /selector\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'celular-selector', testMatch: /selector\.spec/, use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
    { name: 'escritorio-selector', testMatch: /selector\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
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
      COBROS: '1',
    },
  },
});
