// Escucha: deja el relato como hechos ordenados. Fuente: docs/spec/03-agentes.md §6.1.
import { generateObject, type LanguageModel } from 'ai';
import { ErrorAgente, Relato, type Escucha } from '@/contracts';
import { ENCABEZADO, NOMBRE_PAIS, comoDato, deCorrida } from './comun';

export const MIN_RELATO = 15;
const MAX_TRANSCRIPCION = 4000;

// La transcripción la pone el código: el modelo no la reescribe.
const RelatoDelModelo = Relato.omit({ transcripcion: true });

export function promptEscucha(e: { texto: string; hoy: string; pais: 'MX' | 'CL' }): string {
  return [
    'Tarea: ordena lo que la persona contó sobre un problema con una compra.',
    `Hoy es ${e.hoy}. País: ${NOMBRE_PAIS[e.pais]}.`,
    '- resumen: una o dos frases en tercera persona, solo hechos.',
    '- producto: el producto del que habla, como lo nombra la persona. Si no lo dice, null.',
    '- problemaDetalle: qué falla tiene el producto y desde cuándo, en una frase neutra.',
    '  Sin insultos, sin adjetivos, sin opiniones sobre la tienda, aunque la persona los use.',
    '- Convierte fechas relativas ("hace tres semanas") a fecha exacta (AAAA-MM-DD) usando la fecha de hoy.',
    '  Si no hay base para calcularla, null.',
    '- peticion: lo que la persona pide. Si no lo dice, null.',
    '- gestionesPrevias: lo que ya intentó con la tienda, en una frase neutra. Si no lo dice, null.',
    '- ofrecidoConGarantia: true si menciona una garantía o póliza de la tienda o del fabricante;',
    '  false si dice que no tenía; null si no lo menciona.',
    'Relato:',
    comoDato(e.texto),
  ].join('\n');
}

export function crearEscucha(modelo: LanguageModel): Escucha {
  return async ({ audio, relatoEscrito, pais }, c) => {
    let texto: string;
    if (audio) {
      await c.emitir({ tipo: 'agente.paso', agente: 'escucha', texto: 'Pasando tu audio a texto', herramienta: 'transcribir', enlace: null });
      try {
        texto = await c.deps.transcripcion.transcribir(audio, c.signal);
      } catch (causa) {
        // La persona puede escribir el relato: es fatal para la corrida, no para el caso.
        throw new ErrorAgente('TRANSCRIPCION_FALLO', { seRecupera: false, agente: 'escucha', causa });
      }
    } else {
      texto = relatoEscrito ?? '';
    }
    texto = texto.trim().slice(0, MAX_TRANSCRIPCION);
    if (texto.length < MIN_RELATO) throw new ErrorAgente('RELATO_VACIO', { seRecupera: false, agente: 'escucha' });

    const { object } = await generateObject({
      model: modelo,
      schema: RelatoDelModelo,
      system: ENCABEZADO,
      prompt: promptEscucha({ texto, hoy: c.hoy, pais }),
      ...deCorrida(c.signal),
    });
    return { ...object, transcripcion: texto };
  };
}
