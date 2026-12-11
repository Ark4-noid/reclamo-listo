// Textos fijos compartidos por la pantalla, el correo, el PDF y los validadores.
import { PlazoRespuestaCarta, type Carta } from './agentes';

/** Aviso obligatorio (04-base-legal.md, sección 1) con la norma que de verdad cita la carta. */
export function avisoLegal(normaCitada: string = 'la ley de protección al consumidor'): string {
  return 'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. ' +
    `La carta cita ${normaCitada} para respaldar tu petición, ` +
    'pero no reemplaza la opinión de un abogado. Tú decides si la envías.';
}

/** Aviso obligatorio de los reclamos de consumo: pantalla de aprobación y pie del PDF. */
export const AVISO_LEGAL = avisoLegal();

/** Vuelos (C8): la carta cita el artículo 47 Bis de la Ley de Aviación Civil (`src/legal/vuelos.mx.ts`), no la de consumo. */
export const NORMA_CARTA_VUELO = 'el artículo 47 Bis de la Ley de Aviación Civil';

/** El aviso legal del tipo de caso: el vuelo nombra la norma de su carta. */
export function avisoLegalDe(tipo: string): string {
  return tipo === 'vuelo' ? avisoLegal(NORMA_CARTA_VUELO) : AVISO_LEGAL;
}

/** A quién va la carta, en minúscula y con artículo: «la aerolínea» en un vuelo, «la tienda» en lo demás. */
export function destinatarioDe(tipo: string): string {
  return tipo === 'vuelo' ? 'la aerolínea' : 'la tienda';
}

/** «la aerolínea» → «La aerolínea», para empezar una oración. */
export function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Nombre del adjunto con la foto, sin extensión: el pase de abordar en un vuelo, el ticket en lo demás. */
export function nombreFotoDe(tipo: string): string {
  return tipo === 'vuelo' ? 'pase' : 'ticket';
}

/** Aviso visible durante toda la demostración. */
export const AVISO_DEMO = 'Caso de demostración. El correo se envía a un buzón de prueba.';

/** Cierre fijo de la carta. El plazo es una solicitud de la persona, no un plazo legal. */
export function cierreCarta(dias: number, unidad: PlazoRespuestaCarta['unidad'] = 'habiles'): string {
  return `Agradeceré su respuesta por escrito dentro de ${dias} días ${unidad === 'naturales' ? 'naturales' : 'hábiles'}.`;
}

/** The integrator freezes the module's policy in the letter; models cannot change the default. */
export function conPlazoRespuesta(carta: Carta, plazo?: PlazoRespuestaCarta): Carta {
  const { plazoRespuesta: _plazo, ...base } = carta;
  void _plazo;
  return plazo ? { ...base, plazoRespuesta: PlazoRespuestaCarta.parse(plazo) } : base;
}

/**
 * Párrafos de la carta, siempre en el mismo orden:
 * bloqueCompra · parrafoFalla · bloqueLey (si existe) · parrafoPeticion · cierre fijo.
 */
export function parrafosCarta(carta: Carta): string[] {
  return [
    carta.bloqueCompra,
    carta.parrafoFalla,
    carta.bloqueLey,
    carta.parrafoPeticion,
    cierreCarta(carta.plazoRespuesta?.dias ?? carta.plazoRespuestaDiasHabiles, carta.plazoRespuesta?.unidad),
  ]
    .filter((p): p is string => p !== null)
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

/**
 * Texto completo de la carta. Es la ÚNICA función que lo compone: la usan la pantalla,
 * el correo, el PDF y los validadores. No incluye encabezado, saludo ni firma.
 */
export function textoCarta(carta: Carta): string {
  return parrafosCarta(carta).join('\n\n');
}
