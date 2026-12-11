// Corre el orquestador REAL (`procesarCaso` de src/orchestrator) sobre los fixtures de una carpeta,
// con repositorio en memoria, e imprime los eventos a medida que llegan, la duración por etapa,
// la duración total y el caso final.
//
// Uso:  npm run caso -- demo/mx [--hoy=AAAA-MM-DD]
//
// La carpeta trae `relato.txt` y una imagen del comprobante (ticket*.png|jpg|jpeg|webp); si trae
// `nota-de-voz.*`, se envía como audio. El país sale del nombre de la carpeta (mx, cl).
// Las claves reales se toman de .env.local. Termina con código distinto de cero si la corrida
// termina en error, no se cierra, o pasa de 100 s.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import {
  CorridaObsoleta, MIMES_BOLETA,
  type AgenteId, type EventoCaso, type Pais, type RepositorioCasos, type Servicios,
} from '@/contracts';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearCorreoConsola, crearLimitesAbiertos, crearPdfSimple, crearTranscripcionFija } from '@/fakes/serviciosFalsos';
import { procesarCaso } from '@/orchestrator';

for (const archivo of ['.env.local', '.env']) {
  if (existsSync(archivo)) process.loadEnvFile(archivo);
}

const TOPE_MS = 100_000;
const MIME: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
};

function segundos(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function describir(e: EventoCaso): string {
  switch (e.tipo) {
    case 'caso.estado': return `caso.estado      ${e.estado}`;
    case 'agente.inicio': return `agente.inicio    ${e.agente.padEnd(11)} ${e.texto}`;
    case 'agente.paso': return `agente.paso      ${e.agente.padEnd(11)} ${e.texto}${e.herramienta ? `   [${e.herramienta}]` : ''}${e.enlace ? `   ${e.enlace}` : ''}`;
    case 'agente.resultado': return `agente.resultado ${e.agente.padEnd(11)} ${e.texto}${e.datos.length ? `   ${e.datos.map(d => `${d.etiqueta}: ${d.valor}`).join(' · ')}` : ''}`;
    case 'agente.mensaje': return `agente.mensaje   ${e.de} → ${e.para}   ${e.texto}`;
    case 'agente.error': return `agente.error     ${e.agente.padEnd(11)} ${e.texto}${e.seRecupera ? '   (se recupera)' : ''}`;
    case 'caso.listo': return 'caso.listo';
    case 'caso.plazos_guardados': return `caso.plazos_guardados ${e.plazos.length}`;
    case 'entrada.clasificada': return `entrada.clasificada ${e.clasificacion.tipo}`;
    case 'caso.error': return `caso.error       ${e.codigo}   ${e.texto}`;
  }
}

async function main(): Promise<number> {
  const argumentos = process.argv.slice(2);
  const carpeta = argumentos.find(a => !a.startsWith('--'));
  const hoyFijo = argumentos.find(a => a.startsWith('--hoy='))?.slice('--hoy='.length);
  if (!carpeta || !existsSync(carpeta)) {
    console.error('Uso: npm run caso -- <carpeta de fixtures, p. ej. demo/mx> [--hoy=AAAA-MM-DD]');
    return 2;
  }
  if (hoyFijo && !/^\d{4}-\d{2}-\d{2}$/.test(hoyFijo)) {
    console.error('--hoy debe tener el formato AAAA-MM-DD');
    return 2;
  }

  // Fixtures
  const archivos = readdirSync(carpeta);
  const imagen = archivos.find(a => /^ticket|^boleta/i.test(a) && extname(a).toLowerCase() in MIME && MIME[extname(a).toLowerCase()]!.startsWith('image/'))
    ?? archivos.find(a => MIME[extname(a).toLowerCase()]?.startsWith('image/'));
  const audio = archivos.find(a => /^nota-de-voz\./i.test(a) && MIME[extname(a).toLowerCase()]?.startsWith('audio/'));
  const relato = existsSync(join(carpeta, 'relato.txt')) ? readFileSync(join(carpeta, 'relato.txt'), 'utf8').trim() : null;
  if (!imagen || (!relato && !audio)) {
    console.error(`En ${carpeta} faltan fixtures: se necesita una imagen del comprobante y relato.txt o nota-de-voz.*`);
    return 2;
  }
  const mimeImagen = MIME[extname(imagen).toLowerCase()] as (typeof MIMES_BOLETA)[number];
  const pais: Pais = basename(carpeta).toLowerCase().startsWith('cl') ? 'CL' : 'MX';

  // Contenedor: repositorio en memoria; el resto de los servicios no toca nada externo.
  // El reloj avanza de verdad; --hoy solo cambia el día de partida (mediodía en UTC-6).
  const inicioReal = Date.now();
  const base = hoyFijo ? Date.parse(`${hoyFijo}T18:00:00.000Z`) : inicioReal;
  const ahora = () => new Date(base + (Date.now() - inicioReal));
  const repositorio = crearRepositorioMemoria({ ahora });

  let casoId = '';
  let ultimoSeq = 0;
  let inicioCorrida = Date.now();
  const marcas = new Map<number, number>(); // seq → ms desde el inicio de la corrida
  const todos: EventoCaso[] = [];
  const imprimirNuevos = async () => {
    for (const e of await repositorio.leerEventos(casoId, ultimoSeq)) {
      ultimoSeq = e.seq;
      const t = Date.now() - inicioCorrida;
      marcas.set(e.seq, t);
      todos.push(e);
      console.log(`${segundos(t).padStart(7)}  ${describir(e)}`);
    }
  };
  const casos: RepositorioCasos = {
    ...repositorio,
    agregarEvento: async (id, runId, evento) => { await repositorio.agregarEvento(id, runId, evento); await imprimirNuevos(); },
    cerrarCorrida: async (id, runId, cierre) => { const c = await repositorio.cerrarCorrida(id, runId, cierre); await imprimirNuevos(); return c; },
  };
  const servicios: Servicios = {
    casos,
    transcripcion: crearTranscripcionFija(relato ?? undefined),
    correo: crearCorreoConsola({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [] }),
    pdf: crearPdfSimple(),
    limites: crearLimitesAbiertos(),
    ahora,
  };

  const caso = await casos.crear({
    persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
    pais,
    relatoEscrito: relato,
    boleta: { mime: mimeImagen, bytes: new Uint8Array(readFileSync(join(carpeta, imagen))) },
    audio: audio ? { mime: MIME[extname(audio).toLowerCase()]!, bytes: new Uint8Array(readFileSync(join(carpeta, audio))) } : null,
  });
  casoId = caso.id;
  const corrida = await casos.iniciarCorrida(casoId);
  if (corrida.resultado !== 'iniciada') throw new Error(`No se pudo iniciar la corrida: ${corrida.resultado}`);

  console.log(`Caso ${casoId} · ${pais} · ${imagen}${audio ? ` · ${audio}` : ''} · hoy ${ahora().toISOString().slice(0, 10)}\n`);
  inicioCorrida = Date.now();
  let fallo: unknown = null;
  try {
    await procesarCaso(casoId, corrida.runId, servicios);
  } catch (e) {
    fallo = e;
  }
  const totalMs = Date.now() - inicioCorrida;
  await imprimirNuevos();

  // Duración por etapa: de `agente.inicio` al último resultado o error de cada agente.
  const etapas = new Map<AgenteId, { inicio: number; fin: number | null }>();
  for (const e of todos) {
    const t = marcas.get(e.seq) ?? 0;
    if (e.tipo === 'agente.inicio') etapas.set(e.agente, { inicio: t, fin: null });
    if (e.tipo === 'agente.resultado' || e.tipo === 'agente.error') {
      const etapa = etapas.get(e.agente);
      if (etapa) etapa.fin = t;
    }
  }
  console.log('\nDuración por etapa');
  if (etapas.size === 0) console.log('  (sin etapas)');
  for (const [agente, { inicio, fin }] of etapas) {
    console.log(`  ${agente.padEnd(11)} ${fin === null ? 'sin terminar' : segundos(fin - inicio).padStart(7)}   (desde ${segundos(inicio)})`);
  }
  console.log(`Duración total: ${segundos(totalMs)} (objetivo 80 s, tope 100 s)`);

  const final = await repositorio.leer(casoId);
  console.log('\nCaso final');
  console.log(JSON.stringify(final, null, 2));

  if (fallo && !(fallo instanceof CorridaObsoleta)) {
    console.error(`\n✗ procesarCaso lanzó: ${fallo instanceof Error ? fallo.message : String(fallo)}`);
    return 1;
  }
  if (final?.estado !== 'listo_para_aprobar') {
    console.error(`\n✗ La corrida terminó en «${final?.estado}»${final?.error ? `: ${final.error.codigo} — ${final.error.mensaje}` : ''}`);
    return 1;
  }
  if (totalMs > TOPE_MS) {
    console.error(`\n✗ La corrida tardó ${segundos(totalMs)}: pasa del tope de 100 s`);
    return 1;
  }
  console.log(`\n✓ listo_para_aprobar en ${segundos(totalMs)}${totalMs > 80_000 ? ' (sobre el objetivo de 80 s)' : ''}`);
  return 0;
}

main().then(
  (codigo) => { process.exitCode = codigo; },
  (e) => { console.error(`✗ ${e instanceof Error ? e.message : String(e)}`); process.exitCode = 1; },
);
