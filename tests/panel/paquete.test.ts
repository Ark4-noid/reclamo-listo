import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARPETA_PANEL } from './apoyo/cargar';

// Reglas de https://deska.dev/docs/panel-manifest y panel-sandbox (leídas el 10-12-2026).
const TIPOS_PERMITIDOS = ['html', 'js', 'mjs', 'css', 'json', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'woff2', 'md', 'txt'];
const CAMPOS_CONOCIDOS = ['schema', 'id', 'name', 'version', 'description', 'author', 'icon', 'color', 'category', 'permissions', 'network', 'sdk', 'contributes'];

function archivos(carpeta: string, base = ''): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    const relativa = base ? `${base}/${nombre}` : nombre;
    return statSync(ruta).isDirectory() ? archivos(ruta, relativa) : [relativa];
  });
}

const leer = (nombre: string) => readFileSync(join(CARPETA_PANEL, nombre), 'utf8');
const manifiesto = JSON.parse(leer('panel.json')) as Record<string, unknown> & {
  permissions: string[];
  network: string[];
  contributes: { panel: { entry: string; scope: string; size: { width: number; height: number } } };
};

describe('panel.json', () => {
  it('solo trae campos que Deska conoce', () => {
    for (const campo of Object.keys(manifiesto)) expect(CAMPOS_CONOCIDOS, campo).toContain(campo);
  });

  it('cumple los formatos del manifiesto', () => {
    expect(manifiesto.schema).toBe(1);
    expect(manifiesto.id).toMatch(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/);
    expect(manifiesto.id).not.toMatch(/^(dev-|deska-)/);
    expect(manifiesto.version).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/);
    expect(String(manifiesto.name).length).toBeLessThanOrEqual(40);
    expect(String(manifiesto.author).length).toBeLessThanOrEqual(40);
    expect(String(manifiesto.description).length).toBeLessThanOrEqual(140);
    expect(String(manifiesto.description)).not.toContain('\n');
    expect(['productivity', 'media', 'dev', 'ambient', 'other']).toContain(manifiesto.category);
    for (const texto of [manifiesto.name, manifiesto.author]) expect(String(texto)).not.toMatch(/\bdex\b|\bdeska/i);
  });

  it('es la variante con red: sin permiso «agent» y con el host exacto de producción', () => {
    expect(manifiesto.permissions).toEqual([]);
    expect(manifiesto).not.toHaveProperty('agent');
    expect(manifiesto.network).toEqual(['reclamo-listo-omega.vercel.app']);
  });

  it('el panel abre en un tamaño admitido y su página y su ícono existen', () => {
    const { entry, scope, size } = manifiesto.contributes.panel;
    expect(entry).toBe('index.html');
    expect(['workspace', 'global']).toContain(scope);
    for (const lado of [size.width, size.height]) {
      expect(Number.isInteger(lado)).toBe(true);
      expect(lado).toBeGreaterThanOrEqual(200);
      expect(lado).toBeLessThanOrEqual(4000);
    }
    expect(existsSync(join(CARPETA_PANEL, entry))).toBe(true);
    expect(existsSync(join(CARPETA_PANEL, String(manifiesto.icon)))).toBe(true);
  });
});

describe('app.css', () => {
  it('light-dark() solo dentro de @supports, con respaldo fuera (Deska con Chromium < 123)', () => {
    const css = leer('app.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const bloques = css.match(/@supports \(color: light-dark\([^)]*\)\) \{[\s\S]*?\n\}/g) ?? [];
    const fuera = bloques.reduce((resto, bloque) => resto.replace(bloque, ''), css);
    expect(fuera).not.toContain('light-dark(');
    for (const bloque of bloques) {
      for (const [, variable] of bloque.matchAll(/(--[\w-]+):\s*light-dark\(/g)) expect(fuera, variable).toMatch(new RegExp(`${variable}:`));
    }
  });
});

describe('carpeta del panel', () => {
  const lista = archivos(CARPETA_PANEL);

  it('solo trae tipos de archivo que Deska admite', () => {
    for (const archivo of lista) expect(TIPOS_PERMITIDOS, archivo).toContain(archivo.split('.').pop());
  });

  it('trae entre 1 y 5 capturas de menos de 2 MB', () => {
    const capturas = lista.filter((archivo) => archivo.startsWith('screenshots/'));
    expect(capturas.length).toBeGreaterThanOrEqual(1);
    expect(capturas.length).toBeLessThanOrEqual(5);
    for (const captura of capturas) expect(statSync(join(CARPETA_PANEL, captura)).size).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  it('carga el SDK de Deska antes que app.js y nada de otro sitio', () => {
    const html = leer('index.html');
    const sdk = html.indexOf('<script src="/__deska/sdk.js"></script>');
    const app = html.indexOf('src="app.js"');
    expect(sdk).toBeGreaterThan(-1);
    expect(app).toBeGreaterThan(sdk);
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it('el código solo habla con el host declarado y no usa lo que el sandbox prohíbe', () => {
    const codigo = leer('app.js');
    const hosts = [...codigo.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1]);
    for (const host of hosts) expect(manifiesto.network).toContain(host);
    expect(codigo).toContain(`'${manifiesto.network[0]}'`);
    expect(codigo).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB|\beval\(|new Function|innerHTML|window\.open|\balert\(|\bconfirm\(/);
  });

  it('no trae secretos, correos ni ids de casos', () => {
    for (const archivo of lista.filter((nombre) => !nombre.startsWith('screenshots/'))) {
      const texto = leer(archivo);
      expect(texto, archivo).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
      expect(texto, archivo).not.toMatch(/(api[_-]?key|token|secret|password|bearer)\s*[:=]/i);
      expect(texto, archivo).not.toMatch(/\/caso\/[A-Za-z0-9_-]{21}/);
    }
  });
});
