// Standalone real-app recording. Deliberately outside the Vitest and Playwright suites.
import { chromium, type Browser, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import manifest from './tomas.json';
import { correosPrivados, protectRecording } from './privacidad';

// Shared contract authored by the animation worker; no separate filename convention.
// Since v3 the takes live inside each scene piece (`escena` + `tomas`), composited in the 3D phone frame.
const caminos = manifest.bloques.E.piezas[0]!.tomas;
const c1 = manifest.bloques.C1.piezas.find((pieza) => 'escena' in pieza)?.tomas?.telefono.archivo;
if (!c1) throw new Error('tomas.json: C1 has no scene piece with a phone take');
const takes = {
  c1,
  c2: manifest.bloques.C2.piezas[0]!.tomas.telefono.archivo,
  c3: manifest.bloques.C3.piezas[0]!.tomas.telefono.archivo,
  c4: manifest.bloques.C4.piezas[0]!.tomas.telefono.archivo,
  'e-plazos': caminos.retracto.archivo,
  'e-vuelo': caminos.vuelo.archivo,
  'e-cobro': caminos.cobro.archivo,
  'e-suscripcion': caminos.suscripcion.archivo,
};

const root = fileURLToPath(new URL('../../', import.meta.url));
// Carpeta de trabajo de las tomas, fuera del repo. No hay ruta local por defecto: sin VIDEO_OUTPUT_DIR una grabación se detiene.
const defaultOutput = process.env.VIDEO_OUTPUT_DIR?.trim() || undefined;
const MISSING_OUTPUT_DIR = 'Missing VIDEO_OUTPUT_DIR: set it to the takes folder outside the repo, for example "$CARPETA_TRABAJO/reclamo-listo-video/tomas"';
function requiredOutputDir(): string {
  if (!defaultOutput) throw new Error(MISSING_OUTPUT_DIR);
  return defaultOutput;
}
const args = process.argv.slice(2);
const option = (name: string) => {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`Missing value for ${name}`);
  return value;
};
// --probe no escribe nada, así que puede correr sin carpeta; una grabación exige VIDEO_OUTPUT_DIR (ver main).
const output = path.resolve(option('--output') ?? defaultOutput ?? root);
const base = new URL(process.env.BASE_URL ?? 'https://reclamo-listo-omega.vercel.app');
const recipient = process.env.DEMO_RECIPIENT?.trim().toLowerCase();
// Existing no-send demo identity: docs/spec/01-guion-demo.md and playwright.config.ts.
const person = { name: 'Mariana Torres', email: recipient ?? 'mariana@example.com' };
const rawDir = path.join(output, 'raw');
// People's addresses are always covered; the store's public channel (directory domains) stays visible.
const privacidad = { privados: correosPrivados(person.email, recipient, process.env.ALLOWED_RECIPIENTS?.split(',')) };
const timeout = 180_000;
type Take = keyof typeof takes;
interface Flag { enabled: boolean | null; evidence: string }
interface Clip { status: string; file?: string; source: string; reason?: string; start?: number; end?: number }
interface Mark { block: string; second: number; source: string }
interface Reading {
  ahora: string;
  seguimientoPrevisto?: string | null;
  caso: {
    estado: string;
    persona?: { correo: string } | null;
    seguimiento?: { programadoPara: string } | null;
    envio?: { para: string; copiaALaPersona?: boolean } | null;
  };
}
const report = {
  recordedAt: new Date().toISOString(), source: base.origin, viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2, videoSize: { width: 780, height: 1688 },
  clock: 'Seconds from the first browser screencast frame, using its epoch and a monotonic action clock; cuts round to 25 fps.',
  firstFrameEpoch: null as number | null,
  raw: 'raw/recorrido-completo.webm', master: 'recorrido-completo.mp4',
  flags: {} as Record<string, Flag>, marks: [] as Mark[], clips: {} as Partial<Record<Take, Clip>>,
  audio: { mode: 'written', second: null as number | null, duration: null as number | null },
  followup: { mode: 'not recorded', seconds: null as number | null, approvalTextMentions60s: false },
  result: 'not started', notes: [] as string[], defects: [] as string[],
};
const save = () => writeFileSync(path.join(output, 'marcas.json'), JSON.stringify(report, null, 2) + '\n');
const pause = (page: Page, ms = 1800) => page.waitForTimeout(ms);
const visible = (page: Page, name: RegExp) => page.getByRole('heading', { name }).first().isVisible();

function command(binary: string, commandArgs: string[]): string {
  const result = spawnSync(binary, commandArgs, { encoding: 'utf8', windowsHide: true, maxBuffer: 1024 * 1024 });
  // Provider, browser and command errors can include emails, URLs or environment values: never dump them.
  if (result.error || result.status !== 0) throw new Error(`${binary} failed; check its installation and input files`);
  return result.stdout.trim();
}

function reserveProductionRun(): void {
  // Shared across --output directories. A failed run also counts; no automatic retries.
  const budgetDir = path.resolve(requiredOutputDir());
  mkdirSync(budgetDir, { recursive: true });
  const ledger = path.join(budgetDir, '.video-production-runs.json');
  const lock = `${ledger}.lock`;
  const fd = openSync(lock, 'wx');
  try {
    const runs: string[] = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : [];
    if (!Array.isArray(runs) || runs.some(run => typeof run !== 'string')) throw new Error('Invalid production run ledger');
    if (runs.length >= 3) throw new Error('Production budget exhausted: maximum three runs, including rehearsals');
    writeFileSync(ledger, JSON.stringify([...runs, new Date().toISOString()], null, 2) + '\n');
  } finally { closeSync(fd); unlinkSync(lock); }
}

async function detectFlags(page: Page): Promise<void> {
  const single = await page.getByRole('region', { name: 'Tu foto y lo que pasó' }).count() > 0;
  report.flags.ENTRADA_UNICA = { enabled: single, evidence: single ? 'Single-entry photo region' : 'Legacy claim form' };
  const html = await page.content();
  for (const [flag, prop] of [['PLAZOS', 'plazos'], ['VUELOS', 'vuelos'], ['COBROS', 'cobros']] as const) {
    const match = html.match(new RegExp(`\\\\?"${prop}\\\\?":(true|false)`));
    report.flags[flag] = { enabled: match ? match[1] === 'true' : null, evidence: match ? 'Public server-rendered entry configuration' : 'Not exposed by this entry screen' };
  }
  report.flags.SUSCRIPCIONES = {
    enabled: await page.getByRole('link', { name: /Prueba gratis/ }).count() > 0 || /\\?"suscripciones\\?":true/.test(html),
    evidence: 'Public subscription link or entry configuration',
  };
}

async function fillContact(page: Page): Promise<void> {
  for (const [label, value] of [['Tu nombre', person.name], ['Tu correo', person.email]]) {
    const field = page.getByLabel(label!, { exact: true });
    if (await field.count() && await field.first().isVisible()) await field.first().fill(value!);
  }
}

async function upload(page: Page, fixture: string): Promise<void> {
  await page.locator('input[type="file"]').first().setInputFiles(fixture);
}

async function waitForOutcome(page: Page, ready: RegExp): Promise<void> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await visible(page, ready)) return;
    if (await page.getByRole('button', { name: /Intentar de nuevo|Volver a intentar/ }).count()) {
      throw new Error('The real app stopped with a recoverable error; no automatic rerun');
    }
    await pause(page, 500);
  }
  throw new Error('The real app did not reach the expected screen in 180 seconds');
}

async function scrollScreen(page: Page): Promise<void> {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 650) {
    await page.evaluate(top => scrollTo({ top, behavior: 'smooth' }), y);
    await pause(page, 950);
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
  await pause(page);
}

async function readCase(page: Page): Promise<Reading> {
  const id = new URL(page.url()).pathname.split('/')[2];
  if (!id) throw new Error('Missing case identifier');
  const response = await page.request.get(new URL(`/api/casos/${encodeURIComponent(id)}`, base).href);
  if (!response.ok()) throw new Error(`Case read returned HTTP ${response.status()}`);
  return response.json() as Promise<Reading>;
}

async function mainRecording(browser: Browser, wav?: string): Promise<void> {
  const context = await browser.newContext({
    viewport: report.viewport, screen: report.viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'es-MX', timezoneId: 'America/Mexico_City', permissions: ['microphone'],
    recordVideo: { dir: rawDir, size: report.videoSize },
  });
  await protectRecording(context, privacidad);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const start = performance.now();
  const epoch = Date.now();
  await page.screencast.start({ onFrame: ({ timestamp }) => { report.firstFrameEpoch ??= timestamp; } });
  const second = () => Number((Math.max(0, epoch + performance.now() - start - (report.firstFrameEpoch ?? epoch)) / 1000).toFixed(3));
  const mark = (block: string) => { report.marks.push({ block, second: second(), source: base.origin }); save(); };
  try {
    mark('C1');
    await page.goto(base.href, { waitUntil: 'networkidle' });
    if (!await page.locator('[data-video-privacy]').count()) throw new Error('Recording privacy did not initialize; no contact entered');
    await detectFlags(page);
    await pause(page);
    const classification = report.flags.ENTRADA_UNICA?.enabled
      ? page.waitForResponse(r => new URL(r.url()).pathname === '/api/entradas' && r.request().method() === 'POST', { timeout: 60_000 })
      : null;
    await upload(page, path.join(root, 'demo/mx/ticket-coppel.png'));
    if (report.flags.ENTRADA_UNICA?.enabled) {
      const photoResponse = await classification!;
      if (!photoResponse.ok()) throw new Error(`Photo classification returned HTTP ${photoResponse.status()}`);
      await photoResponse.finished();
      await page.getByText('Leyendo tu foto…', { exact: true }).first().waitFor({ state: 'hidden', timeout: 60_000 });
      const choice = page.getByRole('button', { name: /Un ticket o boleta/ });
      if (await choice.count()) await choice.click();
    }
    await fillContact(page);
    if (wav) {
      report.audio = { mode: 'WAV through Chromium microphone', second: second(), duration: Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', wav])) };
      await page.getByRole('button', { name: /Prefiero contarlo con una nota de voz|Grabar nota de voz/ }).click();
      await page.getByRole('timer').waitFor();
      report.audio.second = second();
      await pause(page, (report.audio.duration ?? 0) * 1000);
      await page.getByRole('button', { name: 'Detener', exact: true }).click();
      await page.getByText(/^Nota de voz lista/).waitFor();
    } else {
      await page.getByPlaceholder(/Ejemplo: El 21 de noviembre/).fill(readFileSync(path.join(root, 'demo/mx/relato.txt'), 'utf8').trim());
    }
    const automatic = wav && report.flags.ENTRADA_UNICA?.enabled;
    if (!automatic) await page.getByRole('button', { name: 'Hacer mi reclamo', exact: true }).click();
    await page.waitForURL(/\/caso\/[^/]+$/, { timeout: 60_000 });
    mark('C2');
    await waitForOutcome(page, /Tu reclamo está listo/);
    mark('C3');
    await fillContact(page);
    const reading = await readCase(page);
    const planned = Date.parse(reading.seguimientoPrevisto ?? '') - Date.parse(reading.ahora);
    report.followup.seconds = Number.isFinite(planned) ? Math.round(planned / 1000) : null;
    report.followup.approvalTextMentions60s = /60 segundos|un minuto/i.test(await page.locator('body').innerText());
    await scrollScreen(page);
    if (!recipient) {
      report.result = 'rehearsal completed through C3; stopped before approval';
      report.clips.c4 = { status: 'no disponible', source: base.origin, reason: 'DEMO_RECIPIENT absent; approval and email were not attempted' };
      return;
    }
    // The operator supplies the approved recipient and an allowlist at runtime.
    // The server's private production allowlist cannot be read from the browser.
    const allowed = process.env.ALLOWED_RECIPIENTS?.split(',').map(email => email.trim().toLowerCase());
    if (!allowed?.includes(recipient)) throw new Error('DEMO_RECIPIENT is not verified in ALLOWED_RECIPIENTS; no approval');
    const current = await readCase(page);
    if (current.caso.persona && current.caso.persona.correo.toLowerCase() !== recipient) throw new Error('Case contact does not match the authorized runtime recipient; no approval');
    await page.getByRole('button', { name: 'Aprobar y enviar', exact: true }).click();
    await waitForOutcome(page, /Listo\. Tu reclamo fue enviado/);
    mark('C4');
    const sent = await readCase(page);
    const remaining = Date.parse(sent.caso.seguimiento?.programadoPara ?? '') - Date.parse(sent.ahora);
    await scrollScreen(page);
    if (sent.caso.estado === 'toca_seguimiento' || report.followup.approvalTextMentions60s || (Number.isFinite(remaining) && remaining >= 0 && remaining <= 65_000)) {
      report.followup.mode = 'automatic real server transition';
      mark('C4-followup-wait');
      await page.getByRole('heading', { name: /¿Te respondió/ }).waitFor({ timeout: 90_000 });
    } else {
      report.followup.mode = 'manual existing app link; no accelerated reminder';
      report.notes.push('Do not label this footage as a 60-second reminder: production scheduled the real date.');
      await page.getByRole('button', { name: '¿Ya te respondieron?', exact: true }).click();
    }
    mark('C4-followup');
    await page.getByRole('button', { name: 'No me han respondido', exact: true }).click();
    await waitForOutcome(page, /reclamo ante Profeco está listo/);
    await scrollScreen(page);
    report.result = 'completed through C4';
  } catch (error) {
    report.result = 'interrupted';
    report.defects.push(error instanceof Error && /^(The real app|Photo classification|Case read|Missing case|DEMO_RECIPIENT|Case contact)/.test(error.message) ? error.message : 'Browser action failed; inspect the private raw recording. No automatic retry.');
    process.exitCode = 1;
  } finally {
    mark('END');
    await context.close();
    const video = page.video();
    if (video) await video.saveAs(path.join(output, report.raw));
    save();
  }
}

async function extras(browser: Browser): Promise<void> {
  for (const [key, flag] of [['e-plazos', 'PLAZOS'], ['e-vuelo', 'VUELOS'], ['e-cobro', 'COBROS'], ['e-suscripcion', 'SUSCRIPCIONES']] as const) {
    const clip: Clip = { status: 'no disponible', source: base.origin };
    report.clips[key] = clip;
    if (!report.flags[flag]?.enabled) { clip.reason = 'Path not exposed by the active entry screen'; continue; }
    const fixture = key === 'e-plazos' ? path.join(root, 'demo/mx/ticket-coppel.png')
      : key === 'e-suscripcion' ? path.join(root, 'demo/suscripcion/bienvenida-cine-demo.png')
        : option(key === 'e-vuelo' ? '--flight-image' : '--charge-image');
    if (!fixture || !existsSync(fixture)) { clip.reason = 'No genuine demonstration input was supplied for this path'; continue; }
    const context = await browser.newContext({ viewport: report.viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-MX', recordVideo: { dir: rawDir, size: report.videoSize } });
    await protectRecording(context, privacidad);
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    try {
      const single = report.flags.ENTRADA_UNICA?.enabled;
      await page.goto(new URL(single || key !== 'e-suscripcion' ? '/' : '/suscripcion', base).href, { waitUntil: 'networkidle' });
      await upload(page, fixture);
      if (key === 'e-suscripcion' && !single && !recipient) {
        await pause(page, 4000);
        clip.status = 'parcial';
        clip.reason = 'Real subscription form only; no reminder scheduled without DEMO_RECIPIENT';
      } else {
        if (key === 'e-plazos') {
          await page.getByRole('button', { name: 'Solo guardar mis plazos', exact: true }).click({ timeout: 60_000 });
        } else if (key === 'e-suscripcion') {
          if (!single) { await fillContact(page); await page.getByRole('button', { name: /Avísame a tiempo/ }).click(); }
        } else {
          const storyFile = option(key === 'e-vuelo' ? '--flight-story' : '--charge-story');
          if (!storyFile) throw new Error('Missing genuine demonstration story');
          await page.getByPlaceholder(/Ejemplo:/).fill(readFileSync(storyFile, 'utf8').trim());
          await page.getByRole('button', { name: 'Hacer mi reclamo', exact: true }).click({ timeout: 60_000 });
        }
        await page.waitForURL(/\/(caso|suscripcion)\/[^/]+$/, { timeout: 60_000 });
        const ready = key === 'e-suscripcion' ? /Ya leímos tu captura|Listo\. Te avisamos|te cobra/ : key === 'e-plazos' ? /Tus plazos|plazos.*guardados/i : /Tu reclamo está listo/;
        await waitForOutcome(page, ready);
        await scrollScreen(page);
        clip.status = 'disponible';
      }
    } catch {
      clip.reason = 'Real path did not reach its result; no retries, fabricated responses or approval';
    } finally {
      await context.close();
      const video = page.video();
      if (video) {
        const raw = path.join(rawDir, `${key}.webm`);
        await video.saveAs(raw);
        if (clip.status !== 'no disponible') {
          transcode(raw, path.join(output, takes[key])); clip.file = takes[key]; clip.start = 0;
          clip.end = Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', raw]));
        }
      }
      save();
    }
  }
}

function transcode(input: string, target: string, start?: number, duration?: number): void {
  command('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-n', '-i', input,
    ...(start !== undefined ? ['-ss', String(start)] : []), ...(duration !== undefined ? ['-t', String(duration)] : []),
    '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target]);
}

function exportBlocks(): void {
  const input = path.join(output, report.raw);
  if (!existsSync(input)) return;
  transcode(input, path.join(output, report.master));
  for (const [key, block] of [['c1', 'C1'], ['c2', 'C2'], ['c3', 'C3'], ['c4', 'C4']] as const) {
    const i = report.marks.findIndex(mark => mark.block === block);
    if (i < 0) continue;
    const start = report.marks[i]!.second;
    const end = (report.marks.slice(i + 1).find(mark => /^(C[1-4]|END)$/.test(mark.block)))?.second;
    if (end === undefined || end <= start) continue;
    transcode(input, path.join(output, takes[key]), start, end - start);
    report.clips[key] = { status: report.result === 'interrupted' && report.marks.at(-2)?.block === block ? 'parcial' : 'disponible', source: base.origin, file: takes[key], start, end };
  }
}

async function main(): Promise<void> {
  if (args.includes('--help')) {
    console.log('npx tsx scripts/video/grabar-recorrido.ts [--wav note.wav] [--output directory] [--probe]\nBASE_URL defaults to production. DEMO_RECIPIENT absent: stop before approval. Optional E inputs: --flight-image/--flight-story and --charge-image/--charge-story.');
    return;
  }
  const valueOptions = ['--wav', '--output', '--flight-image', '--flight-story', '--charge-image', '--charge-story'];
  let positionalWavs = 0;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (valueOptions.includes(arg)) { option(arg); i++; }
    else if (arg !== '--probe' && !(/\.wav$/i.test(arg) && !arg.startsWith('-') && ++positionalWavs === 1)) throw new Error('Unknown argument; use --help before recording');
  }
  if (base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new Error('BASE_URL must be an origin without credentials, query or fragment');
  if (recipient && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) throw new Error('Invalid DEMO_RECIPIENT; value suppressed');
  const probe = args.includes('--probe');
  const allowlist = process.env.ALLOWED_RECIPIENTS?.split(',').map(email => email.trim().toLowerCase());
  if (!probe && recipient && !allowlist?.includes(recipient)) throw new Error('DEMO_RECIPIENT requires a verified runtime ALLOWED_RECIPIENTS entry; no app writes');
  if (!probe) requiredOutputDir();
  if (!probe && existsSync(path.join(output, 'marcas.json'))) throw new Error('Output already contains a run; choose a fresh --output directory');
  // la nota de voz del micrófono simulado: --wav, el WAV posicional o la variable RECLAMO_NOTA_VOZ (la de Mariana es sintética)
  let wav = option('--wav') ?? args.find((arg, i) => /\.wav$/i.test(arg) && (i === 0 || !args[i - 1]?.startsWith('--'))) ??
    (process.env.RECLAMO_NOTA_VOZ || undefined);
  if (!probe) {
    command('ffmpeg', ['-version']); command('ffprobe', ['-version']);
    mkdirSync(rawDir, { recursive: true });
    if (wav) {
      const input = path.resolve(wav);
      const duration = Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', input]));
      if (!Number.isFinite(duration) || duration < 1 || duration > 60) throw new Error('WAV duration must be between 1 and 60 seconds');
      wav = path.join(rawDir, 'microphone.wav');
      command('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-n', '-i', input, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', wav]);
    }
    reserveProductionRun();
  }
  // Windows Chromium screencast otherwise captures CSS pixels and pads the rest gray.
  const browser = await chromium.launch({ headless: false, args: ['--force-device-scale-factor=2', ...(wav ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] : [])] });
  try {
    if (probe) {
      const page = await browser.newPage();
      await page.goto(base.href, { waitUntil: 'networkidle' });
      await detectFlags(page);
      console.log(JSON.stringify(report.flags, null, 2));
      return;
    }
    await mainRecording(browser, wav);
    exportBlocks();
    await extras(browser);
  } finally {
    await browser.close();
    if (!probe) { save(); console.log(`${report.result}\nClips and redacted timings: ${output}`); }
  }
}

main().catch(error => {
  const safe = error instanceof Error && /^(Missing value|Missing VIDEO_OUTPUT_DIR|Unknown argument|Invalid DEMO_RECIPIENT|DEMO_RECIPIENT requires|Output already contains|Production budget exhausted|BASE_URL must|WAV duration must|ffmpeg failed|ffprobe failed)/.test(error.message);
  console.error(safe ? error.message : 'Recording could not finish. Inspect marcas.json and the private raw recording; no automatic retry.');
  process.exitCode = 1;
});
