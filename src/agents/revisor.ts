// Revisor: tono y claridad de la carta. Fuente: docs/spec/03-agentes.md §6.6.
// Los validadores de código los corre el orquestador antes de llamar a este agente.
import { generateObject, type LanguageModel } from 'ai';
import { z } from 'zod';
import { textoCarta, type Revisor, type RevisionCarta } from '@/contracts';
import { ENCABEZADO, comoDato, deCorrida } from './comun';

const RevisionDelModelo = z.object({
  aprobada: z.boolean(),
  problemas: z.array(z.object({
    tipo: z.enum(['acusacion', 'amenaza', 'tono', 'peticion_confusa']),
    detalle: z.string().max(240),
    fragmento: z.string().max(240).nullable(),
  })).max(8),
  indicaciones: z.string().max(500).nullable(),
});

export function promptRevisor(carta: string, asunto: string): string {
  return [
    'Tarea: revisa esta carta de reclamo antes de que la vea la persona. Sé estricto.',
    'Rechaza si encuentras cualquiera de estos problemas:',
    ' - acusacion: atribuye delito, fraude, engaño, negligencia o mala fe a la empresa.',
    ' - amenaza: amenaza con prensa, redes sociales, demandas o sanciones.',
    ' - tono: insultos, sarcasmo, mayúsculas de enojo, exigencias groseras.',
    ' - peticion_confusa: no queda claro qué se pide.',
    'Citar lo que dispone una ley y pedir respuesta en un plazo no es una amenaza.',
    'Si rechazas, escribe en "indicaciones" qué cambiar, en una o dos frases concretas.',
    'Si todo está bien, aprobada: true y problemas vacío.',
    'Asunto:',
    comoDato(asunto),
    'Carta:',
    comoDato(carta),
  ].join('\n');
}

export function crearRevisor(modelo: LanguageModel): Revisor {
  return async ({ carta }, c) => {
    await c.emitir({ tipo: 'agente.paso', agente: 'revisor', texto: 'Revisando el tono y la claridad', herramienta: 'revisar', enlace: null });
    const { object } = await generateObject({
      model: modelo,
      schema: RevisionDelModelo,
      system: ENCABEZADO,
      prompt: promptRevisor(textoCarta(carta), carta.asunto),
      ...deCorrida(c.signal),
    });
    const problemas = object.problemas.map(p => ({ ...p, origen: 'revisor' as const }));
    // Aprobada solo si no hay ningún problema; un rechazo sin problemas concretos cuenta como de tono.
    if (!object.aprobada && problemas.length === 0) {
      problemas.push({ tipo: 'tono', detalle: (object.indicaciones ?? 'El revisor no aprobó la carta.').slice(0, 240), fragmento: null, origen: 'revisor' });
    }
    const revision: RevisionCarta = {
      aprobada: problemas.length === 0,
      problemas,
      indicaciones: problemas.length === 0 ? null : (object.indicaciones ?? problemas.map(p => p.detalle).join(' ').slice(0, 500)),
    };
    return revision;
  };
}
