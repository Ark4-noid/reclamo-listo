// Modelos simulados del AI SDK para probar los agentes reales sin llamar a ningún proveedor.
import { MockLanguageModelV2 } from 'ai/test';
import type { Contexto, EventoNuevo, Servicios } from '@/contracts';
import { HOY_DEMO } from '@/fakes/casoEjemplo';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearCorreoConsola, crearLimitesAbiertos, crearPdfSimple, crearTranscripcionFija } from '@/fakes/serviciosFalsos';

type Llamada = ConstructorParameters<typeof MockLanguageModelV2>[0] extends infer O
  ? O extends { doGenerate?: infer F } ? (F extends (o: infer P) => unknown ? P : never) : never
  : never;

const USO = { inputTokens: 10, outputTokens: 10, totalTokens: 20 };

/** Lo que responde el modelo en un turno: un objeto (JSON), un texto, llamadas a herramientas o un error. */
export type Turno =
  | { objeto: unknown }
  | { texto: string }
  | { herramientas: { nombre: string; entrada: unknown }[] }
  | { error: Error };

function respuesta(turno: Turno, n: number) {
  if ('error' in turno) throw turno.error;
  if ('herramientas' in turno) {
    return {
      content: turno.herramientas.map((h, i) => ({ type: 'tool-call' as const, toolCallId: `llamada-${n}-${i}`, toolName: h.nombre, input: JSON.stringify(h.entrada) })),
      finishReason: 'tool-calls' as const, usage: USO, warnings: [],
    };
  }
  const text = 'texto' in turno ? turno.texto : JSON.stringify(turno.objeto);
  return { content: [{ type: 'text' as const, text }], finishReason: 'stop' as const, usage: USO, warnings: [] };
}

/** Todo el texto que recibió el modelo en una llamada (sistema, mensajes y resultados de herramientas). */
export function textoDe(llamada: Llamada): string {
  return JSON.stringify(llamada.prompt);
}

/** Modelo que responde según una función: recibe la llamada y devuelve el turno. */
export function modeloQue(responder: (llamada: Llamada, n: number) => Turno | Promise<Turno>): MockLanguageModelV2 {
  let n = 0;
  return new MockLanguageModelV2({
    doGenerate: async (llamada) => {
      n += 1;
      return respuesta(await responder(llamada, n), n);
    },
  });
}

/** Modelo que responde los turnos en orden; si se le llama de más, falla. */
export function modeloEnOrden(...turnos: Turno[]): MockLanguageModelV2 {
  return modeloQue((_llamada, n) => turnos[n - 1] ?? { error: new Error(`El modelo simulado no esperaba la llamada ${n}`) });
}

export const sinLlamar = () => modeloQue(() => ({ error: new Error('Este modelo no debía llamarse') }));

export function contexto(cambios: Partial<Contexto> & { transcripcion?: Servicios['transcripcion'] } = {}) {
  const eventos: EventoNuevo[] = [];
  const deps: Servicios = {
    casos: crearRepositorioMemoria(),
    transcripcion: cambios.transcripcion ?? crearTranscripcionFija(),
    correo: crearCorreoConsola({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [], silencioso: true }),
    pdf: crearPdfSimple(),
    limites: crearLimitesAbiertos(),
    ahora: () => new Date(`${HOY_DEMO}T18:00:00.000Z`),
  };
  const c: Contexto = {
    deps,
    hoy: cambios.hoy ?? HOY_DEMO,
    signal: cambios.signal ?? new AbortController().signal,
    emitir: async (e) => { eventos.push(e); },
  };
  return { c, eventos, deps };
}

export const pasos = (eventos: EventoNuevo[]) => eventos.flatMap(e => (e.tipo === 'agente.paso' ? [`${e.agente}:${e.herramienta}`] : []));
