// Genera deska-panel/plazos/nucleo.js desde el núcleo de plazos (src/services/plazos).
// Uso: npx tsx scripts/generar-panel-plazos.ts
// La prueba tests/panel-plazos/igualdad.test.ts falla si la copia del panel difiere.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const raiz = fileURLToPath(new URL('..', import.meta.url));
export const ENTRADA = `${raiz}src/services/plazos/paquete-panel.ts`;
export const SALIDA = `${raiz}deska-panel/plazos/nucleo.js`;

const CABECERA =
  '// ARCHIVO GENERADO por scripts/generar-panel-plazos.ts desde src/services/plazos. No lo edites a mano.\n' +
  '// Una prueba (tests/panel-plazos/igualdad.test.ts) falla si difiere del núcleo o de la tabla de normas.\n';

/** El texto exacto de nucleo.js. Determinista: mismo código, misma versión de esbuild, mismo texto. */
export async function generarNucleo(): Promise<string> {
  const r = await build({
    entryPoints: [ENTRADA],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'none',
    tsconfig: `${raiz}tsconfig.json`,
    logLevel: 'silent',
  });
  const [salida] = r.outputFiles;
  if (!salida) throw new Error('esbuild no produjo salida');
  return CABECERA + salida.text.replaceAll('\r\n', '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(SALIDA, await generarNucleo(), 'utf8');
  console.log(`Escrito ${SALIDA}`);
}
