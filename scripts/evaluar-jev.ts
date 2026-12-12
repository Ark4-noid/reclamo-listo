// Evaluación REAL del clasificador rápido (Jev) sobre los documentos de demo. Uso: npx tsx scripts/evaluar-jev.ts [foto.jpg…]
// Corre solo si TYPESAFE_API_KEY está en el entorno (o en .env.local / .env); sin ella, avisa y termina sin error.
// Cada documento pasa por el mismo camino que en producción: preparar la imagen, una pregunta choice, tope de 3 s.
// Imprime decisión, tipo, país, confianzas, acierto y latencia por documento. Nunca imprime la clave ni el contenido de la imagen.
// Los archivos extra que se pasen como argumentos se evalúan como controles negativos (fotos que no son documentos).
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import sharp from 'sharp';
import type { Pais, TipoDocumento } from '@/contracts';
import { crearConsultaJev, decidirConJev, lineaRegistroJev, UMBRAL_JEV } from '@/services/entradas/jev';

for (const archivo of ['.env.local', '.env']) {
  if (existsSync(archivo)) process.loadEnvFile(archivo);
}

const clave = (process.env.TYPESAFE_API_KEY ?? '').trim();
if (!clave) {
  console.log('Pendiente: falta TYPESAFE_API_KEY en el entorno local. No se llamó a Jev.');
  process.exit(0);
}

type Caso = { nombre: string; esperado: TipoDocumento; pais: Pais | null; bytes: () => Promise<Uint8Array> };
const archivo = (ruta: string) => async () => new Uint8Array(readFileSync(ruta));

/** Control negativo sin archivos binarios en el repo: un paisaje dibujado (cielo, sol, montañas, pasto), sin texto. */
async function paisaje(): Promise<Uint8Array> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
    <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a90d9"/><stop offset="1" stop-color="#cfe8ff"/></linearGradient></defs>
    <rect width="1200" height="800" fill="url(#c)"/>
    <circle cx="950" cy="170" r="80" fill="#ffd34d"/>
    <polygon points="0,560 260,260 520,560" fill="#6b7a8f"/><polygon points="360,560 700,200 1040,560" fill="#56657a"/>
    <polygon points="230,320 260,260 290,320" fill="#fff"/><polygon points="660,250 700,200 740,250" fill="#fff"/>
    <rect y="540" width="1200" height="260" fill="#4f9a3a"/>
    <circle cx="180" cy="620" r="60" fill="#2f6b24"/><rect x="170" y="640" width="20" height="90" fill="#6b4423"/>
  </svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer());
}

const CASOS: Caso[] = [
  { nombre: 'demo/mx/ticket-coppel.png', esperado: 'boleta', pais: 'MX', bytes: archivo('demo/mx/ticket-coppel.png') },
  { nombre: 'demo/vuelo/pase-abordar-aero-demo.png', esperado: 'pase_abordar', pais: 'MX', bytes: archivo('demo/vuelo/pase-abordar-aero-demo.png') },
  { nombre: 'demo/mx/estado-cuenta-banco-demo.png', esperado: 'estado_cuenta', pais: 'MX', bytes: archivo('demo/mx/estado-cuenta-banco-demo.png') },
  { nombre: 'demo/suscripcion/bienvenida-cine-demo.png', esperado: 'suscripcion', pais: 'MX', bytes: archivo('demo/suscripcion/bienvenida-cine-demo.png') },
  { nombre: 'control negativo: paisaje sin texto', esperado: 'otro', pais: null, bytes: paisaje },
  ...process.argv.slice(2).map(ruta => ({
    nombre: `control negativo: ${basename(ruta)}`, esperado: 'otro' as const, pais: null, bytes: archivo(ruta),
  })),
];

const consultar = crearConsultaJev({ apiKey: clave });
let aciertos = 0;
console.log(`Clasificador rápido (Jev) · umbral ${UMBRAL_JEV} · ${CASOS.length} documentos\n`);
for (const caso of CASOS) {
  const bytes = await caso.bytes();
  const mime = bytes[0] === 0x89 ? 'image/png' : 'image/jpeg';
  const d = await decidirConJev({ mime, bytes }, { consultar });
  // Acierto: en un documento, Jev decide el tipo y el país correctos; en un control negativo, Jev responde y no
  // decide («otro», confianza baja o país dudoso). Un error o un tiempo vencido nunca cuenta como acierto.
  const acierto = caso.esperado === 'otro'
    ? d.decision === 'dudar' && (d.motivo === 'otro' || d.motivo === 'confianza_baja' || d.motivo === 'pais_dudoso')
    : d.decision === 'usar' && d.tipo === caso.esperado && d.pais === caso.pais;
  if (acierto) aciertos += 1;
  console.log(`${acierto ? '✓' : '✗'} ${caso.nombre} · esperado ${caso.esperado}${caso.pais ? ` en ${caso.pais}` : ''} · ${d.ms} ms`);
  console.log(`  ${lineaRegistroJev(d)}`);
}
console.log(`\nAcierto: ${aciertos}/${CASOS.length}`);
process.exitCode = aciertos === CASOS.length ? 0 : 1;
