// Dónde dejan sus capturas las suites e2e (QA del 12-12, B4).
// Van a `test-results/capturas/<corte>/`, que git ignora: correr las pruebas no ensucia el repo.
// Las capturas versionadas del README (las de la marca 2.0) están en otra carpeta y ninguna prueba escribe ahí.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const RAIZ_CAPTURAS = join('test-results', 'capturas');

/** Carpeta de capturas de un corte («v2-c9»), creada si hace falta. */
export function carpetaCapturas(corte: string): string {
  const carpeta = join(RAIZ_CAPTURAS, corte);
  mkdirSync(carpeta, { recursive: true });
  return carpeta;
}
