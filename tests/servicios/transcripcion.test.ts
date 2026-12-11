import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ErrorReclamo } from '@/contracts';
import { MODELO_TRANSCRIPCION, crearTranscripcionElevenLabs } from '@/services';
import { diagnosticoError } from '@/orchestrator/diagnosticoError';

type Llamada = { url: string; init: RequestInit };

function preparar(responder: (l: Llamada) => Response | Promise<Response>, limiteMs?: number) {
  const llamadas: Llamada[] = [];
  const falso: typeof fetch = async (url, init = {}) => {
    const llamada = { url: String(url), init };
    llamadas.push(llamada);
    return responder(llamada);
  };
  return { llamadas, servicio: crearTranscripcionElevenLabs({ apiKey: 'clave-de-prueba', fetch: falso, limiteMs }) };
}

const audio = { mime: 'audio/webm', bytes: new Uint8Array([26, 69, 223, 163, 1, 2, 3]) };
const ok = (texto: unknown) => Response.json({ language_code: 'spa', text: texto, words: [] });

const codigo = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (x: unknown) => x);
  if (!(e instanceof ErrorReclamo)) throw new Error(`se esperaba un ErrorReclamo y llegó ${String(e)}`);
  return e.codigo;
};

describe('transcripción con ElevenLabs', () => {
  it('conserva estado e identificador para diagnóstico, sin leer el cuerpo de error', async () => {
    const respuesta = new Response('SECRETO_PERSONAL', { status: 503, headers: { 'request-id': 'a1b2c3d4-e5f6-47a8-9b0c-d1e2f3a4b5c6' } });
    const { servicio } = preparar(() => respuesta);
    const error = await servicio.transcribir(audio).catch((e: unknown) => e);
    expect(diagnosticoError(error)).toBe('clase=ErrorReclamo causa=TranscripcionProveedorError http=503 peticion=a1b2c3d4-e5f6-47a8-9b0c-d1e2f3a4b5c6');
    expect(respuesta.bodyUsed).toBe(false);
    expect(JSON.stringify(error)).not.toContain('SECRETO');
  });

  it('envía el audio como multipart con model_id y language_code=es, y devuelve el texto', async () => {
    const { llamadas, servicio } = preparar(() => ok('  Hola. Compré una pantalla\nen Coppel  y dejó de encender. '));
    expect(await servicio.transcribir(audio)).toBe('Hola. Compré una pantalla en Coppel y dejó de encender.');

    expect(llamadas).toHaveLength(1);
    const { url, init } = llamadas[0]!;
    expect(url).toBe('https://api.elevenlabs.io/v1/speech-to-text');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'xi-api-key': 'clave-de-prueba' });
    const cuerpo = init.body as FormData;
    expect(MODELO_TRANSCRIPCION).toBe('scribe_v2');
    expect(cuerpo.get('model_id')).toBe('scribe_v2');
    expect(cuerpo.get('language_code')).toBe('es');
    expect(cuerpo.get('tag_audio_events')).toBe('false');
    const archivo = cuerpo.get('file') as File;
    expect(archivo.name).toBe('relato.webm');
    expect(archivo.type).toBe('audio/webm');
    expect(new Uint8Array(await archivo.arrayBuffer())).toEqual(audio.bytes);
  });

  it('nombra el archivo según el tipo del audio', async () => {
    const nombres: string[] = [];
    const { servicio } = preparar(l => {
      nombres.push(((l.init.body as FormData).get('file') as File).name);
      return ok('hola');
    });
    for (const mime of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'AUDIO/MP4', 'audio/desconocido']) {
      await servicio.transcribir({ mime, bytes: audio.bytes });
    }
    expect(nombres).toEqual(['relato.webm', 'relato.m4a', 'relato.mp3', 'relato.wav', 'relato.ogg', 'relato.m4a', 'relato.webm']);
  });

  it('un audio sin voz devuelve texto vacío (el orquestador decide RELATO_VACIO)', async () => {
    const { servicio } = preparar(() => ok('   '));
    expect(await servicio.transcribir(audio)).toBe('');
  });

  it('si ElevenLabs responde con error, sin texto o no responde, lanza TRANSCRIPCION_FALLO sin exponer la clave', async () => {
    const respuestas: (() => Response | Promise<Response>)[] = [
      () => Response.json({ detail: { status: 'invalid_api_key' } }, { status: 401 }),
      () => new Response('demasiadas peticiones', { status: 429 }),
      () => Response.json({ language_code: 'spa' }),
      () => new Response('<html>', { status: 200 }),
      () => { throw new TypeError('fetch failed'); },
    ];
    for (const responder of respuestas) {
      const { servicio } = preparar(responder);
      const error = await servicio.transcribir(audio).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ErrorReclamo);
      expect((error as ErrorReclamo).codigo).toBe('TRANSCRIPCION_FALLO');
      expect(`${(error as Error).message} ${String((error as Error).cause)}`).not.toContain('clave-de-prueba');
    }
  });

  it('respeta su propio tope de tiempo', async () => {
    const { servicio } = preparar(l => new Promise<Response>((_, rechazar) => {
      l.init.signal?.addEventListener('abort', () => rechazar(l.init.signal?.reason));
    }), 30);
    expect(await codigo(servicio.transcribir(audio))).toBe('TRANSCRIPCION_FALLO');
  });

  it('si la corrida aborta, propaga ese aborto y no llama después', async () => {
    const control = new AbortController();
    const { llamadas, servicio } = preparar(l => new Promise<Response>((_, rechazar) => {
      l.init.signal?.addEventListener('abort', () => rechazar(l.init.signal?.reason));
    }));
    const pendiente = servicio.transcribir(audio, control.signal);
    const motivo = new Error('presupuesto agotado');
    control.abort(motivo);
    await expect(pendiente).rejects.toBe(motivo);

    await expect(servicio.transcribir(audio, control.signal)).rejects.toBe(motivo);
    expect(llamadas).toHaveLength(1);
  });
});

// Prueba contra ElevenLabs: PRUEBA_ELEVENLABS_REAL=1 y PRUEBA_AUDIOS con rutas separadas por «;».
// Lee ELEVENLABS_API_KEY de .env.local. Cada audio debe decir algo sobre una «pantalla».
const MIME: Record<string, string> = { '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const audiosReales = (process.env.PRUEBA_AUDIOS ?? '').split(';').map(r => r.trim()).filter(Boolean);

describe.runIf(process.env.PRUEBA_ELEVENLABS_REAL === '1' && audiosReales.length > 0)('transcripción · ElevenLabs real', () => {
  it.each(audiosReales)('transcribe %s', async ruta => {
    try {
      process.loadEnvFile('.env.local');
    } catch { /* la clave puede venir del entorno */ }
    const servicio = crearTranscripcionElevenLabs({ apiKey: process.env.ELEVENLABS_API_KEY ?? '' });
    const texto = await servicio.transcribir({ mime: MIME[extname(ruta).toLowerCase()] ?? 'audio/webm', bytes: new Uint8Array(readFileSync(ruta)) });
    console.log(`[ElevenLabs] ${extname(ruta)} → «${texto}»`);
    expect(texto.toLowerCase()).toContain('pantalla');
  }, 60_000);
});
