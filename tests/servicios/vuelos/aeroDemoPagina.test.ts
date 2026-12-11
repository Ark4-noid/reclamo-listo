// Revisión PR #78 (#7): la página de la aerolínea ficticia solo existe con VUELOS encendida.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exigirPaginaAeroDemo } from '@/services/vuelos/paginaAeroDemo';

afterEach(() => { vi.unstubAllEnvs(); });

describe('/demo/aero-demo', () => {
  it('con VUELOS apagada responde 404', () => {
    vi.stubEnv('VUELOS', '0');
    expect(() => exigirPaginaAeroDemo()).toThrow(/404|NOT_FOUND/);
  });

  it('con VUELOS encendida se muestra', () => {
    vi.stubEnv('VUELOS', '1');
    expect(() => exigirPaginaAeroDemo()).not.toThrow();
  });

  it('el layout aplica la guarda en cada petición y no se prerenderiza', () => {
    const layout = readFileSync('src/app/(demo)/demo/aero-demo/layout.tsx', 'utf8');
    expect(layout).toContain("export const dynamic = 'force-dynamic'");
    expect(layout).toContain('exigirPaginaAeroDemo()');
  });
});
