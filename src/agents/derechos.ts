// Derechos: qué norma respalda el reclamo, con artículo y plazo. Fuente: docs/spec/03-agentes.md §6.3.
// Dos llamadas: una con herramientas y otra de salida estructurada. El plazo lo calcula el código.
import { generateObject, generateText, stepCountIs, tool, type LanguageModel } from 'ai';
import { z } from 'zod';
import { AnalisisDerechoBase, Fecha, Pais, Peticion, type AnalisisDerecho, type Derechos, type ResultadoPlazo } from '@/contracts';
import { REGLA_DE_PAIS, normasDe, plazo } from '@/legal';
import { fechaLarga } from '@/lib/fechas';
import { ENCABEZADO, NOMBRE_PAIS, comoDato, deCorrida } from './comun';

// El plazo y el origen los fija el código: el modelo no los escribe.
const AnalisisDelModelo = AnalisisDerechoBase.omit({ fechaLimite: true, diasRestantes: true, origen: true });

export const PASOS_DERECHOS = 4;

export function promptDerechos(hechos: unknown): string {
  return [
    'Tarea: identifica qué norma de protección al consumidor respalda este reclamo.',
    '1. Llama a consultarBaseLegal con el país. Solo puedes usar normas de esa lista, por su id,',
    '   y cada una solo en la situación que indica su campo "cuandoUsar".',
    '2. Llama a calcularPlazo. No calcules fechas por tu cuenta.',
    '3. Decide el escenario:',
    '   - dentro_de_plazo: el plazo calculado no ha vencido.',
    '   - revisar_garantia: el plazo calculado venció. NO digas que la persona perdió sus derechos:',
    '     puede tener una garantía de la tienda o del fabricante por más tiempo.',
    '   - fuera_de_alcance: no es un producto nuevo comprado a una empresa',
    '     (servicio, usado, entre particulares, vehículo, inmueble). En ese caso no lleva normas',
    '     y explicas el motivo en motivoFueraDeAlcance.',
    '4. peticionRecomendada: respeta lo que pidió la persona si la norma lo permite.',
    '   Si no pidió nada, recomienda "cambio".',
    '5. explicacionSimple: dos frases para alguien que no conoce la ley.',
    'No opines sobre si la persona va a ganar. No menciones multas ni montos.',
    'No afirmes que la tienda fue negligente ni que incumplió la ley.',
    'Hechos:',
    comoDato(JSON.stringify(hechos, null, 2)),
  ].join('\n');
}

export function crearDerechos(modelo: LanguageModel): Derechos {
  return async ({ hechos }, c) => {
    const consultas: string[] = [];
    let calculado: ResultadoPlazo | null = null;

    const herramientas = {
      consultarBaseLegal: tool({
        description: 'Devuelve las normas verificadas disponibles para un país. Solo se pueden citar estas.',
        inputSchema: z.object({ pais: Pais }),
        execute: async ({ pais }) => {
          const normas = normasDe(pais);
          await c.emitir({
            tipo: 'agente.paso', agente: 'derechos', herramienta: 'consultar_ley', enlace: normas[0]?.fuenteUrl ?? null,
            texto: `Consultando la base legal de ${NOMBRE_PAIS[pais]}: ${normas.length} normas verificadas`,
          });
          const vista = normas.map(n => ({ id: n.id, cita: n.cita, resumen: n.resumen, escenarios: n.escenarios, cuandoUsar: n.cuandoUsar, requiere: n.requiere }));
          consultas.push(`consultarBaseLegal(${pais}) → ${JSON.stringify(vista)}`);
          return vista;
        },
      }),
      calcularPlazo: tool({
        description: 'Calcula la fecha límite de un plazo legal y los días que quedan.',
        inputSchema: z.object({
          regla: z.enum(['reclamo_art93_mx', 'garantia_legal_cl']),
          fechaRecepcion: Fecha,
          fechaComprobante: Fecha,
          peticion: Peticion,
        }),
        execute: async (e) => {
          const r = plazo(e, c.hoy);
          await c.emitir({
            tipo: 'agente.paso', agente: 'derechos', herramienta: 'calcular_plazo', enlace: null,
            texto: `Calculando el plazo: hasta el ${fechaLarga(r.fechaLimite)}`,
          });
          consultas.push(`calcularPlazo(${JSON.stringify(e)}) → ${JSON.stringify(r)}`);
          return r;
        },
      }),
    };

    const razonado = await generateText({
      model: modelo,
      system: ENCABEZADO,
      prompt: promptDerechos(hechos),
      tools: herramientas,
      stopWhen: stepCountIs(PASOS_DERECHOS),
      ...deCorrida(c.signal),
    });

    // El plazo que vale es el de los hechos del caso, no el de los argumentos que eligió el modelo.
    calculado = plazo({
      regla: REGLA_DE_PAIS[hechos.pais],
      fechaRecepcion: hechos.fechaRecepcion,
      fechaComprobante: hechos.fechaCompra,
      peticion: hechos.peticion ?? 'cambio',
    }, c.hoy);

    const { object } = await generateObject({
      model: modelo,
      schema: AnalisisDelModelo,
      system: ENCABEZADO,
      prompt: [
        'Tarea: escribe el análisis final de este reclamo con el formato pedido.',
        'Usa solo ids de normas que estén en el resultado de consultarBaseLegal.',
        `El plazo calculado ${calculado.vencido ? 'YA VENCIÓ: el escenario no puede ser dentro_de_plazo' : 'NO ha vencido'}.`,
        'En fuera_de_alcance: normaPrincipal null y normasApoyo vacío.',
        'Hechos:',
        comoDato(JSON.stringify(hechos, null, 2)),
        'Resultados de las herramientas:',
        comoDato(consultas.join('\n') || 'Ninguna herramienta respondió.'),
        'Tu razonamiento anterior:',
        comoDato(razonado.text || '(sin texto)'),
      ].join('\n'),
      ...deCorrida(c.signal),
    });

    const dentro = object.escenario === 'dentro_de_plazo';
    const analisis: AnalisisDerecho = {
      ...object,
      fechaLimite: dentro ? calculado.fechaLimite : null,
      diasRestantes: dentro ? calculado.diasRestantes : null,
      origen: 'agente',
    };
    return analisis;
  };
}
