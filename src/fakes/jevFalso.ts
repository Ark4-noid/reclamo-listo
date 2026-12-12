// Jev falso: responde a la consulta del clasificador rápido sin red. Solo pruebas y desarrollo local.
import type { ConsultarJev } from '@/services/entradas/jev';
import { ErrorHttpJev, OPCIONES_JEV, OPCIONES_PAIS_JEV } from '@/services/entradas/jev';

export type GuionJev =
  | {
    opcion: keyof typeof OPCIONES_JEV | (string & {}); confianza: number;
    /** País del documento; por omisión México con confianza 1. */
    pais?: keyof typeof OPCIONES_PAIS_JEV | (string & {}); confianzaPais?: number;
  }
  | { estado: number }
  | { tipo: 'tiempo' }
  | { tipo: 'invalida'; cuerpo?: unknown }
  | { tipo: 'red' };

function choice(opciones: readonly string[], opcion: string, confianza: number) {
  const resto = (1 - confianza) / (opciones.length - 1);
  return {
    type: 'choice', choice: opcion, confidence: confianza,
    probabilities: Object.fromEntries(opciones.map(o => [o, o === opcion ? confianza : resto])),
  };
}

/** Una respuesta de System One con la forma documentada para las dos preguntas `choice` (tipo y país). */
export function respuestaJevFalsa(opcion: string, confianza: number, pais = 'mexico', confianzaPais = 1) {
  return {
    model: 'jev-1.14.0',
    answers: {
      tipo: choice(Object.keys(OPCIONES_JEV), opcion, confianza),
      pais: choice(Object.keys(OPCIONES_PAIS_JEV), pais, confianzaPais),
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
    if ('opcion' in paso) return respuestaJevFalsa(paso.opcion, paso.confianza, paso.pais, paso.confianzaPais);
    if ('estado' in paso) throw new ErrorHttpJev(paso.estado);
    if (paso.tipo === 'red') throw new TypeError('fetch failed');
    if (paso.tipo === 'invalida') return paso.cuerpo ?? { model: 'jev-1.14.0', answers: {} };
    return new Promise<never>((_, rechazar) => {
      signal.addEventListener('abort', () => rechazar(new DOMException('Abortada', 'AbortError')), { once: true });
    });
  };
  return Object.assign(consultar, { llamadas });
}
