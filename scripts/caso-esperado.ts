// Regenera demo/mx/caso-esperado.json a partir del caso de ejemplo de src/fakes.
// Uso: npx tsx scripts/caso-esperado.ts
import { writeFileSync } from 'node:fs';
import { Caso } from '@/contracts';
import { casoEjemplo } from '@/fakes/casoEjemplo';

const caso = Caso.parse(casoEjemplo());
writeFileSync('demo/mx/caso-esperado.json', `${JSON.stringify(caso, null, 2)}\n`);
console.log('demo/mx/caso-esperado.json escrito');
