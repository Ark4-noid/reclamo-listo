// Prueba de humo REAL (docs/spec/07-plan-construccion.md, sección 2). Uso: npm run humo
// Llama a los proveedores con las claves de .env.local. Cada línea imprime ✓ o ✗ con el motivo.
// Nunca imprime valores de variables: los mensajes de error se sanean antes de mostrarse.
import { existsSync, readFileSync } from 'node:fs';
import { createAnthropic } from '@ai-sdk/anthropic';
import { Redis } from '@upstash/redis';
import { generateObject, generateText } from 'ai';
import { Resend } from 'resend';
import { z } from 'zod';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import { crearPdfSimple } from '@/fakes/serviciosFalsos';

for (const archivo of ['.env.local', '.env']) {
  if (existsSync(archivo)) process.loadEnvFile(archivo);
}

const env = (nombre: string): string => (process.env[nombre] ?? '').trim();
const MODEL_MAIN = env('MODEL_MAIN') || 'claude-sonnet-5-5';
const MODEL_FAST = env('MODEL_FAST') || 'claude-haiku-5-5';
const SECRETAS = [
  'ANTHROPIC_API_KEY', 'ELEVENLABS_API_KEY', 'RESEND_API_KEY', 'KV_REST_API_URL', 'KV_REST_API_TOKEN',
  'DEMO_INBOX', 'ALLOWED_RECIPIENTS', 'EMAIL_FROM',
];

function sanear(texto: string): string {
  let limpio = texto;
  for (const nombre of SECRETAS) {
    for (const valor of env(nombre).split(',').map(v => v.trim())) {
      if (valor.length >= 6) limpio = limpio.split(valor).join(`<${nombre}>`);
    }
  }
  return limpio.replace(/\s+/g, ' ').slice(0, 300);
}

function motivo(e: unknown): string {
  if (e instanceof Error) {
    const estado = (e as { statusCode?: number }).statusCode;
    return sanear(`${e.name}${estado ? ` ${estado}` : ''}: ${e.message}`);
  }
  return sanear(typeof e === 'string' ? e : JSON.stringify(e));
}

type Estado = 'ok' | 'parcial' | 'fallo';
type Resultado = { punto: string; nombre: string; estado: Estado; detalle: string };
/** Una comprobación devuelve el detalle (✓) o un resultado parcial, que NO cuenta como ✓. */
type Salida = string | { parcial: string };
const MARCA: Record<Estado, string> = { ok: '✓', parcial: '◐', fallo: '✗' };
const resultados: Resultado[] = [];

async function comprobar(punto: string, nombre: string, variables: string[], fn: () => Promise<Salida>): Promise<void> {
  const inicio = Date.now();
  let estado: Estado = 'fallo';
  let detalle: string;
  const faltan = variables.filter(v => !env(v));
  if (faltan.length > 0) {
    detalle = `falta la variable ${faltan.join(', ')}`;
  } else {
    try {
      const salida = await fn();
      estado = typeof salida === 'string' ? 'ok' : 'parcial';
      detalle = sanear(typeof salida === 'string' ? salida : salida.parcial);
    } catch (e) {
      detalle = motivo(e);
    }
  }
  const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
  resultados.push({ punto, nombre, estado, detalle });
  console.log(`${MARCA[estado]} ${punto} ${nombre} — ${detalle} (${segundos} s)`);
}

const anthropic = createAnthropic({ apiKey: env('ANTHROPIC_API_KEY') });
const limite = (ms: number) => AbortSignal.timeout(ms);
const ticket = readFileSync('demo/mx/ticket-coppel.png');

// Tono de 1,5 s en WAV (16 kHz, mono). Sirve para confirmar el model_id; no contiene voz.
function wavDePrueba(): Uint8Array {
  const frecuencia = 16_000;
  const muestras = Math.floor(frecuencia * 1.5);
  const b = Buffer.alloc(44 + muestras * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + muestras * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(frecuencia, 24); b.writeUInt32LE(frecuencia * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(muestras * 2, 40);
  for (let i = 0; i < muestras; i += 1) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / frecuencia) * 8000), 44 + i * 2);
  return new Uint8Array(b);
}

function audioDePrueba(): { nombre: string; mime: string; bytes: Uint8Array; conVoz: boolean } {
  const candidatos: [string, string][] = [
    ['demo/mx/nota-de-voz.webm', 'audio/webm'], ['demo/mx/nota-de-voz.m4a', 'audio/mp4'],
    ['demo/mx/nota-de-voz.mp3', 'audio/mpeg'], ['demo/mx/nota-de-voz.wav', 'audio/wav'],
  ];
  for (const [ruta, mime] of candidatos) {
    if (existsSync(ruta)) return { nombre: ruta.split('/').pop()!, mime, bytes: new Uint8Array(readFileSync(ruta)), conVoz: true };
  }
  return { nombre: 'tono.wav', mime: 'audio/wav', bytes: wavDePrueba(), conVoz: false };
}

async function main(): Promise<void> {
  console.log(`Prueba de humo · ${new Date().toISOString()} · MODEL_MAIN=${MODEL_MAIN} · MODEL_FAST=${MODEL_FAST}\n`);

  // 1. Salida estructurada con los dos modelos.
  const DosCampos = z.object({ tienda: z.string(), total: z.number() });
  for (const [letra, modelo] of [['a', MODEL_MAIN], ['b', MODEL_FAST]] as const) {
    await comprobar(`1${letra}`, `generateObject con ${modelo}`, ['ANTHROPIC_API_KEY'], async () => {
      const { object } = await generateObject({
        model: anthropic(modelo), schema: DosCampos, maxRetries: 0, abortSignal: limite(60_000),
        prompt: 'Extrae los datos: "Compré en Coppel por 8,999.00 pesos".',
      });
      if (object.total !== 8999) throw new Error(`total inesperado: ${JSON.stringify(object)}`);
      return `tienda=${object.tienda}, total=${object.total}`;
    });
  }

  // 2. Visión: el ticket de demo.
  await comprobar('2', `generateObject con ${MODEL_MAIN} y ticket-coppel.png`, ['ANTHROPIC_API_KEY'], async () => {
    const { object } = await generateObject({
      model: anthropic(MODEL_MAIN), maxRetries: 0, abortSignal: limite(60_000),
      schema: z.object({ tienda: z.string(), fechaCompra: z.string().describe('AAAA-MM-DD'), total: z.number(), folio: z.string() }),
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: 'Lee este ticket de compra de México. Fechas en formato día/mes/año. El total como número.' },
          { type: 'image', image: new Uint8Array(ticket), mediaType: 'image/png' },
        ],
      }],
    });
    const leido = `tienda=${object.tienda}, fecha=${object.fechaCompra}, total=${object.total}, folio=${object.folio}`;
    if (!/coppel/i.test(object.tienda) || object.total !== 8999 || object.fechaCompra !== '2026-11-21') throw new Error(`lectura inesperada: ${leido}`);
    return leido;
  });

  // 3. Búsqueda web del proveedor, acotada a coppel.com.
  await comprobar('3', 'generateText con web_search acotada a coppel.com', ['ANTHROPIC_API_KEY'], async () => {
    const resultado = await generateText({
      model: anthropic(MODEL_MAIN), maxRetries: 0, abortSignal: limite(90_000),
      tools: { web_search: anthropic.tools.webSearch_20250305({ maxUses: 1, allowedDomains: ['coppel.com'] }) },
      prompt: 'Busca una vez en el sitio oficial de Coppel su canal de atención a clientes y dime qué página lo publica.',
    });
    const llamadas = resultado.steps.flatMap(s => s.toolCalls).filter(c => c.toolName === 'web_search').length;
    const fuentes = resultado.sources.flatMap(f => (f.sourceType === 'url' ? [new URL(f.url).hostname] : []));
    if (llamadas === 0 && fuentes.length === 0) throw new Error('el modelo respondió sin usar la búsqueda web');
    const ajenas = fuentes.filter(h => h !== 'coppel.com' && !h.endsWith('.coppel.com'));
    if (ajenas.length > 0) throw new Error(`fuentes fuera de coppel.com: ${[...new Set(ajenas)].join(', ')}`);
    return `${llamadas} búsqueda(s), ${fuentes.length} fuente(s): ${[...new Set(fuentes)].slice(0, 3).join(', ') || 'ninguna'}`;
  });

  // 4. Redis: escribir, leer y SET NX.
  await comprobar('4', 'Redis: escribir, leer y SET NX', ['KV_REST_API_URL', 'KV_REST_API_TOKEN'], async () => {
    const redis = new Redis({ url: env('KV_REST_API_URL'), token: env('KV_REST_API_TOKEN') });
    const clave = `humo:${Date.now()}`;
    try {
      await redis.set(clave, 'uno', { ex: 60 });
      const leido = await redis.get<string>(clave);
      if (leido !== 'uno') throw new Error(`se leyó ${JSON.stringify(leido)}`);
      const segundo = await redis.set(clave, 'dos', { nx: true, ex: 60 });
      if (segundo !== null) throw new Error('SET NX escribió sobre una clave existente');
      const libre = await redis.set(`${clave}:nx`, 'uno', { nx: true, ex: 60 });
      if (libre !== 'OK') throw new Error('SET NX no escribió en una clave libre');
      return 'SET, GET y SET NX correctos';
    } finally {
      await redis.del(clave, `${clave}:nx`).catch(() => undefined);
    }
  });

  // 5 y 6. Resend. El único destino es DEMO_INBOX.
  const variablesCorreo = ['RESEND_API_KEY', 'EMAIL_FROM', 'DEMO_INBOX'];
  const resend = new Resend(env('RESEND_API_KEY') || 're_falta');
  const marca = Date.now();

  await comprobar('5', 'Resend: correo a DEMO_INBOX con PDF, ticket y replyTo', variablesCorreo, async () => {
    const pdf = await crearPdfSimple().generar(casoEjemplo());
    const { data, error } = await resend.emails.send({
      from: env('EMAIL_FROM'), to: env('DEMO_INBOX'), replyTo: env('DEMO_INBOX'),
      subject: 'Prueba de humo de Reclamo Listo: correo con adjuntos',
      text: 'Prueba de humo del paquete 0. Debe traer reclamo.pdf y ticket.png, con tildes correctas: ¿sí? ¡sí!',
      attachments: [
        { filename: 'reclamo.pdf', content: Buffer.from(pdf) },
        { filename: 'ticket.png', content: ticket },
      ],
    }, { idempotencyKey: `humo-correo-${marca}` });
    if (error || !data) throw new Error(`${error?.name ?? 'sin datos'}: ${error?.message ?? ''}`);
    return `enviado, id ${data.id}. Revisar el buzón: PDF y ticket adjuntos`;
  });

  await comprobar('6', 'Resend: correo programado a 60 s y su cancelación', variablesCorreo, async () => {
    const { data, error } = await resend.emails.send({
      from: env('EMAIL_FROM'), to: env('DEMO_INBOX'),
      subject: 'Prueba de humo de Reclamo Listo: programado (no debe llegar)',
      text: 'Si este correo llegó, la cancelación falló.',
      scheduledAt: new Date(Date.now() + 60_000).toISOString(),
    }, { idempotencyKey: `humo-aviso-${marca}` });
    if (error || !data) throw new Error(`al programar, ${error?.name ?? 'sin datos'}: ${error?.message ?? ''}`);
    const cancelacion = await resend.emails.cancel(data.id);
    if (cancelacion.error) throw new Error(`programado (${data.id}) pero no se pudo cancelar: ${cancelacion.error.message}`);
    return `programado y cancelado, id ${data.id}`;
  });

  // 7. ElevenLabs Speech-to-Text. Confirma el model_id.
  await comprobar('7', 'ElevenLabs: transcribir un audio corto', ['ELEVENLABS_API_KEY'], async () => {
    const audio = audioDePrueba();
    const intentos: string[] = [];
    for (const modelId of ['scribe_v2', 'scribe_v1']) {
      const cuerpo = new FormData();
      cuerpo.append('file', new Blob([new Uint8Array(audio.bytes)], { type: audio.mime }), audio.nombre);
      cuerpo.append('model_id', modelId);
      cuerpo.append('language_code', 'es');
      const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST', headers: { 'xi-api-key': env('ELEVENLABS_API_KEY') }, body: cuerpo, signal: limite(60_000),
      });
      if (r.ok) {
        const texto = (((await r.json()) as { text?: string }).text ?? '').trim();
        const rechazados = intentos.length ? `; rechazados: ${intentos.join(' | ')}` : '';
        if (!audio.conVoz) {
          // Un tono sin voz no prueba la transcripción: el resultado es parcial, no ✓.
          return {
            parcial: `clave y model_id aceptados (${modelId}, ${audio.nombre}); transcripción sin verificar: ` +
              `falta demo/mx/nota-de-voz.{webm,m4a,mp3,wav}. Plan B (R1, R19): relato escrito${rechazados}`,
          };
        }
        if (texto.length === 0) throw new Error(`model_id=${modelId} aceptó ${audio.nombre} pero devolvió un texto vacío`);
        return `model_id=${modelId}, ${audio.nombre} transcrito: «${texto.slice(0, 80)}»${rechazados}`;
      }
      intentos.push(`${modelId} → ${r.status} ${(await r.text()).slice(0, 120)}`);
    }
    throw new Error(intentos.join(' | '));
  });

  const cuenta = (e: Estado) => resultados.filter(r => r.estado === e).length;
  console.log(`\n${cuenta('ok')} de ${resultados.length} comprobaciones en ✓ · ${cuenta('parcial')} parcial(es) ◐ · ${cuenta('fallo')} en ✗.`);
  if (cuenta('ok') < resultados.length) {
    console.log('Planes B (docs/spec/08-riesgos.md): 1-2 → R18 · 3 → R17 · 5-6 → R14/R16 · 7 → R19/R1.');
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(`La prueba de humo se interrumpió: ${motivo(e)}`);
  process.exitCode = 1;
});
