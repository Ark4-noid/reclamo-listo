// QA del 12-12, B4: las suites e2e no escriben capturas en carpetas versionadas.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RAIZ_CAPTURAS, carpetaCapturas } from '../apoyo/capturas';

const VERSIONADA = ['docs', 'capturas'].join('/');

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta).flatMap(nombre => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe('capturas de las suites e2e (B4)', () => {
  it('se guardan bajo test-results/, que git ignora', () => {
    expect(RAIZ_CAPTURAS.split(sep)).toEqual(['test-results', 'capturas']);
    expect(carpetaCapturas('v2-c9').split(sep)).toEqual(['test-results', 'capturas', 'v2-c9']);
    expect(readFileSync('.gitignore', 'utf8').split(/\r?\n/)).toContain('test-results/');
  });

  it('ninguna prueba ni configuración de Playwright nombra la carpeta versionada de capturas', () => {
    const fuentes = [
      ...archivos('tests').filter(f => /\.(ts|tsx|mjs)$/.test(f)),
      ...readdirSync('.').filter(f => /^playwright\..*config\.ts$/.test(f)),
    ];
    expect(fuentes.length).toBeGreaterThan(50);
    expect(fuentes.filter(f => readFileSync(f, 'utf8').includes(VERSIONADA))).toEqual([]);
  });
});
