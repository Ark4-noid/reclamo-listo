import { defineConfig, devices } from '@playwright/test';

// Solo configuración: las pruebas de punta a punta las escribe el paquete 4 en tests/e2e.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'telefono', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    env: { USE_FAKES: '1' },
  },
});
