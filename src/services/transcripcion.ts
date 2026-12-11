// Transcripción con ElevenLabs Speech-to-Text, por HTTP (docs/spec/02-arquitectura.md, sección 1).
// POST multipart con `file`, `model_id` y `language_code=es`; cabecera `xi-api-key`.
import { ErrorReclamo, type Archivo, type ServicioTranscripcion } from '@/contracts';

export const URL_ELEVENLABS = 'https://api.elevenlabs.io/v1/speech-to-text';
/** Modelo vigente de la familia Scribe, confirmado por la prueba de humo del paquete 0. */
export const MODELO_TRANSCRIPCION = 'scribe_v2';
/** Tope propio de la llamada. El presupuesto de la corrida llega además por `signal`. */
export const LIMITE_TRANSCRIPCION_MS = 45_000;

const EXTENSION: Record<string, string> = {
  'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg',
};

export type OpcionesTranscripcion = {
  /** ELEVENLABS_API_KEY */
  apiKey: string;
  fetch?: typeof fetch;
  limiteMs?: number;
};

/**
 * Devuelve el texto transcrito, sin espacios de sobra (puede ser vacío si no hubo voz).
 * Si ElevenLabs falla o no responde, lanza ErrorReclamo('TRANSCRIPCION_FALLO').
 * Si `signal` se aborta, propaga ese aborto tal cual: lo decide quien lo abortó.
 */
export function crearTranscripcionElevenLabs(o: OpcionesTranscripcion): ServicioTranscripcion {
  const pedir = o.fetch ?? fetch;
  const limiteMs = o.limiteMs ?? LIMITE_TRANSCRIPCION_MS;

  return {
    async transcribir(audio: Archivo, signal?: AbortSignal) {
      signal?.throwIfAborted();
      // El navegador puede agregar parámetros al tipo ('audio/webm;codecs=opus').
      const mime = audio.mime.split(';')[0]?.trim().toLowerCase() ?? '';
      const cuerpo = new FormData();
      cuerpo.append('file', new Blob([new Uint8Array(audio.bytes)], { type: mime || 'application/octet-stream' }), `relato.${EXTENSION[mime] ?? 'webm'}`);
      cuerpo.append('model_id', MODELO_TRANSCRIPCION);
      cuerpo.append('language_code', 'es');
      cuerpo.append('tag_audio_events', 'false'); // sin marcas como «(risas)» en el texto

      const limite = AbortSignal.timeout(limiteMs);
      let respuesta: Response;
      let datos: unknown;
      try {
        respuesta = await pedir(URL_ELEVENLABS, {
          method: 'POST',
          headers: { 'xi-api-key': o.apiKey },
          body: cuerpo,
          signal: signal ? AbortSignal.any([signal, limite]) : limite,
        });
        datos = respuesta.ok ? await respuesta.json() : null;
      } catch (e) {
        if (signal?.aborted) throw signal.reason;
        throw new ErrorReclamo('TRANSCRIPCION_FALLO', { causa: e });
      }
      if (!respuesta.ok) {
        const causa = Object.assign(new Error('Transcription provider request failed'), {
          name: 'TranscripcionProveedorError', statusCode: respuesta.status,
          responseHeaders: { 'request-id': respuesta.headers.get('request-id') ?? respuesta.headers.get('x-request-id') },
        });
        throw new ErrorReclamo('TRANSCRIPCION_FALLO', { causa });
      }
      const texto = (datos as { text?: unknown } | null)?.text;
      if (typeof texto !== 'string') {
        throw new ErrorReclamo('TRANSCRIPCION_FALLO', { causa: new Error('ElevenLabs respondió sin texto') });
      }
      return texto.replace(/\s+/g, ' ').trim();
    },
  };
}
