// Jev falso: responde a la consulta del clasificador rápido sin red. Solo pruebas y desarrollo local.
import type { ConsultarJev } from '@/services/entradas/jev';
import { ErrorHttpJev, OPCIONES_JEV } from '@/services/entradas/jev';

export type GuionJev =
  | { opcion: keyof typeof OPCIONES_JEV | (string & {}); confianza: number }
  | { estado: number }
  | { tipo: 'tiempo' }
  | { tipo: 'invalida'; cuerpo?: unknown }
  | { tipo: 'red' };

/** Una respuesta de System One con la forma documentada para una pregunta `choice`. */
export function respuestaJevFalsa(opcion: string, confianza: number) {
  const resto = (1 - confianza) / (Object.keys(OPCIONES_JEV).length - 1);
  return {
    model: 'jev-1.14.0',
    answers: {
      tipo: {
        type: 'choice', choice: opcion, confidence: confianza,
        probabilities: Object.fromEntries(Object.keys(OPCIONES_JEV).map(o => [o, o === opcion ? confianza : resto])),
      },
    },
    usage: { input_tokens: 900, output_tokens: 6 },
  };
}

export type JevFalso = ConsultarJev & { llamadas: unknown[] };

/** Cada llamada queda registrada. «tiempo» no responde nunca y respeta la señal de cancelación. */
export function crearJevFalso(guion: GuionJev | ((peticion: unknown) => GuionJev)): JevFalso {
  const llamadas: unknown[] = [];
  const consultar = async (peticion: unknown, signal: AbortSignal) => {
    llamadas.push(peticion);
    const paso = typeof guion === 'function' ? guion(peticion) : guion;
    if ('opcion' in paso) return respuestaJevFalsa(paso.opcion, paso.confianza);
    if ('estado' in paso) throw new ErrorHttpJev(paso.estado);
    if (paso.tipo === 'red') throw new TypeError('fetch failed');
    if (paso.tipo === 'invalida') return paso.cuerpo ?? { model: 'jev-1.14.0', answers: {} };
    return new Promise<never>((_, rechazar) => {
      signal.addEventListener('abort', () => rechazar(new DOMException('Abortada', 'AbortError')), { once: true });
    });
  };
  return Object.assign(consultar, { llamadas });
}
