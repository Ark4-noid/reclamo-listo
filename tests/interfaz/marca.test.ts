// Corte C1 · comprobaciones estáticas de la marca (docs/spec/v2/03-marca-en-app.md).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync('src/app/tokens.css', 'utf8');
const globales = readFileSync('src/app/globals.css', 'utf8');

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

/** Valor de una variable dentro del primer bloque que abre con `selector`. */
function valorEn(css: string, selector: string, variable: string): string | undefined {
  const inicio = css.indexOf(selector);
  if (inicio < 0) return undefined;
  const bloque = css.slice(inicio, css.indexOf('}', inicio));
  return new RegExp(`${variable}:\\s*([^;]+);`).exec(bloque)?.[1]?.trim();
}

describe('tokens de color (EV-30)', () => {
  it('claro: papel #F7F5F0 y petróleo #0E6B63', () => {
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-bg')).toBe('#F7F5F0');
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-primary')).toBe('#0E6B63');
  });

  it('oscuro, solo por el sistema: #0D1716 y #4FC7B8', () => {
    const oscuro = tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)'));
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-bg')).toBe('#0D1716');
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-primary')).toBe('#4FC7B8');
  });

  it('no hay tema oscuro por atributo: el oscuro no se elige, sigue al sistema (EV-31)', () => {
    expect(tokens).not.toMatch(/\[data-theme="dark"\]\s*\{/);
    expect(globales).not.toMatch(/data-theme="dark"/);
  });

  it('la hoja de la carta es blanca en los dos modos (EV-32)', () => {
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-paper')).toBe('#FFFFFF');
    const oscuro = tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)'));
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-paper')).toBe('#FFFFFF');
  });
});

describe('alias de los colores del MVP', () => {
  const alias: Record<string, string> = {
    fondo: 'bg', papel: 'surface', tinta: 'text', 'tinta-suave': 'muted', borde: 'line', acento: 'primary',
    'acento-suave': 'primary-soft', ambar: 'turn-fg', 'ambar-suave': 'turn-bg', rojo: 'error-fg', 'rojo-suave': 'error-bg',
  };
  for (const [viejo, nuevo] of Object.entries(alias)) {
    it(`--color-${viejo} apunta a --ui-${nuevo}`, () => {
      expect(globales).toContain(`--color-${viejo}: var(--ui-${nuevo});`);
    });
  }

  it('los alias van en @theme inline, para que data-theme="light" los cambie dentro de un contenedor', () => {
    expect(globales).toMatch(/@theme inline\s*\{[\s\S]*--color-papel: var\(--ui-surface\)/);
  });
});

describe('sin blancos escritos a mano (EV-35)', () => {
  it('escanea todo src sin procesos externos ni blancos escritos a mano', () => {
    const usos = archivos('src')
      .filter(f => /\.(tsx?|css)$/.test(f))
      .flatMap(f =>
        readFileSync(f, 'utf8')
          .split('\n')
          .map((l, i) => ({ f, i: i + 1, l }))
          .filter(({ l }) => /\b(text-white|bg-white)\b/.test(l)),
      )
      .map(({ f, i }) => `${f}:${i}`);
    expect(usos).toEqual([]);
  }, 30_000); // Shared machines: bound filesystem work explicitly, without a subprocess timeout.
});

describe('favicon (EV-36)', () => {
  it('public/icono.svg es el ticket de la marca sobre petróleo', () => {
    const icono = readFileSync('public/icono.svg', 'utf8');
    expect(icono).toContain('fill="#0E6B63"');
    expect(icono).toContain('fill="#F7F5F0"');
  });
});
