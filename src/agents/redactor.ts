// Redactor: escribe los dos párrafos que no son datos fijos. Fuente: docs/spec/03-agentes.md §6.5.
// Los datos de la compra y lo que dispone la ley los arma el código (src/orchestrator/bloques).
import { generateObject, type LanguageModel } from 'ai';
import { z } from 'zod';
import { conPlazoRespuesta, textoCarta, type Hechos, type Norma, type PlazoRespuestaCarta, type Redactor, type RevisionCarta } from '@/contracts';
import { armarCarta } from '@/orchestrator/bloques';
import { peticionDePlantilla } from '@/orchestrator/plantillas';
import { MAX_PALABRAS } from '@/orchestrator/validadores';
import { ENCABEZADO, comoDato, deCorrida } from './comun';

const ParrafosDelModelo = z.object({
  asunto: z.string().min(1).max(120),
  parrafoFalla: z.string().min(1).max(500),
  parrafoPeticion: z.string().min(1).max(400),
});

export const MAX_PALABRAS_FALLA = 70;
export const MAX_PALABRAS_PETICION = 50;
const MARGEN_PALABRAS = 10;
const MIN_PALABRAS_PARRAFO = 12;

const contar = (texto: string) => texto.split(/\s+/).filter(p => p.length > 0).length;

/**
 * Cuántas palabras puede usar cada párrafo libre para que la carta completa no pase de
 * `MAX_PALABRAS`: al tope se le resta lo que ya ocupan los bloques fijos y el cierre.
 */
export function topesDePalabras(hechos: Hechos, normas: readonly Norma[], hoy: string, plazo?: PlazoRespuestaCarta): { falla: number; peticion: number } {
  const fijo = contar(textoCarta(conPlazoRespuesta(armarCarta({ hechos, normas, asunto: 'x', parrafoFalla: '', parrafoPeticion: '', version: 1, fecha: hoy, origen: 'redactor' }), plazo)));
  const libre = Math.max(2 * MIN_PALABRAS_PARRAFO, MAX_PALABRAS - fijo - MARGEN_PALABRAS);
  const peticion = Math.min(MAX_PALABRAS_PETICION, Math.max(MIN_PALABRAS_PARRAFO, Math.floor(libre * 0.4)));
  const falla = Math.min(MAX_PALABRAS_FALLA, Math.max(MIN_PALABRAS_PARRAFO, libre - peticion));
  return { falla, peticion };
}

export function promptRedactor(e: {
  nombre: string; hechos: Hechos; peticionTexto: string; topes: { falla: number; peticion: number }; correccion: RevisionCarta | null;
}): string {
  const { hechos } = e;
  const indicaciones = e.correccion
    ? [e.correccion.indicaciones, ...e.correccion.problemas.map(p => p.detalle)].filter(Boolean).join(' ').slice(0, 900)
    : null;
  return [
    `Tarea: escribe dos párrafos de una carta de reclamo de ${e.nombre} dirigida a ${hechos.tienda}.`,
    'El sistema ya escribió los datos de la compra y lo que dispone la ley. No los repitas:',
    'no escribas montos, fechas de compra, números de folio ni números de artículo.',
    `- parrafoFalla: qué falla presenta el producto y desde cuándo. Solo hechos. Máximo ${e.topes.falla} palabras.`,
    `- parrafoPeticion: qué se solicita, en una frase clara: ${e.peticionTexto} Máximo ${e.topes.peticion} palabras.`,
    `- asunto: "Reclamo por ${hechos.producto}" o similar. Sin adjetivos. Máximo 120 caracteres.`,
    'Tono: firme, respetuoso y breve. Primera persona. Trato de "ustedes".',
    'Prohibido:',
    ' - Acusar de fraude, estafa, engaño, robo, negligencia o mala fe.',
    ' - Amenazar (prensa, redes sociales, demandas, "me veré obligado a").',
    ' - Afirmar que la empresa "violó" o "incumplió" la ley.',
    ' - Mencionar multas, sanciones o indemnizaciones.',
    ' - Mencionar leyes o artículos.',
    ' - Decir que un derecho, una garantía o un plazo se perdió o venció.',
    ' - Copiar insultos o desahogos del relato.',
    ' - Escribir palabras completas en mayúsculas, enlaces o datos personales (RFC, CURP, tarjetas).',
    'Datos del caso:',
    comoDato(JSON.stringify({
      producto: hechos.producto,
      problema: hechos.problema,
      problemaDetalle: hechos.problemaDetalle,
      fechaFalla: hechos.fechaFalla,
      gestionesPrevias: hechos.gestionesPrevias,
    }, null, 2)),
    ...(indicaciones ? ['El revisor devolvió la versión anterior. Corrige esto:', comoDato(indicaciones)] : []),
  ].join('\n');
}

export function crearRedactor(modelo: LanguageModel): Redactor {
  return async ({ hechos, derecho, normas, nombre, version, correccion }, c) => {
    await c.emitir({
      tipo: 'agente.paso', agente: 'redactor', herramienta: 'escribir', enlace: null,
      texto: correccion ? 'Reescribiendo la falla y la petición' : 'Escribiendo la falla y la petición',
    });
    const { object } = await generateObject({
      model: modelo,
      schema: ParrafosDelModelo,
      system: ENCABEZADO,
      prompt: promptRedactor({
        nombre,
        hechos,
        peticionTexto: peticionDePlantilla(derecho.escenario, derecho.peticionRecomendada),
        topes: topesDePalabras(hechos, normas, c.hoy, c.plazoRespuesta),
        correccion,
      }),
      ...deCorrida(c.signal),
    });
    return conPlazoRespuesta(armarCarta({ hechos, normas, ...object, version, fecha: c.hoy, origen: 'redactor' }), c.plazoRespuesta);
  };
}
