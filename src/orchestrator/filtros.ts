// Filtros de texto en código puro (docs/spec/03-agentes.md §7). Los usan los validadores de la
// carta, los bloques deterministas y la plantilla. Cada uno devuelve los problemas que encontró.
import type { ProblemaCarta } from '@/contracts';

type Tipo = ProblemaCarta['tipo'];

export function problema(tipo: Tipo, detalle: string, fragmento: string | null = null): ProblemaCarta {
  return {
    tipo,
    detalle: detalle.slice(0, 240),
    fragmento: fragmento === null ? null : fragmento.trim().slice(0, 240),
    origen: 'codigo',
  };
}

/** Minúsculas y sin tildes ni diéresis ('Engaño' → 'engano'). */
export function plano(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Lista negra. Los patrones corren sobre el texto plano (sin tildes, en minúsculas) y exigen
// palabra completa: «robo» no rechaza «robot», ni «engaño» rechaza «enganche».
const LISTA_NEGRA: readonly { tipo: Tipo; patron: RegExp }[] = [
  { tipo: 'acusacion', patron: /\bfraud\w*/g },
  { tipo: 'acusacion', patron: /\bestaf\w*/g },
  { tipo: 'acusacion', patron: /\brob(?:o|os|ar|aron|an|aba|aban)\b/g },
  { tipo: 'acusacion', patron: /\bladron(?:es|a|as)?\b/g },
  { tipo: 'acusacion', patron: /\bdelit\w*/g },
  { tipo: 'acusacion', patron: /\bdelincuen\w*/g },
  { tipo: 'acusacion', patron: /\bmala fe\b/g },
  { tipo: 'acusacion', patron: /\bengan(?:o|os|a|an|ar|aron|ado|ada|ados|adas|oso|osa)\b/g },
  { tipo: 'acusacion', patron: /\bnegligen\w*/g },
  { tipo: 'tono', patron: /\bsinverguenza\w*/g },
  { tipo: 'tono', patron: /\bburl\w*/g },
  { tipo: 'amenaza', patron: /\bdemand\w*/g },
  { tipo: 'amenaza', patron: /\bredes sociales\b/g },
  { tipo: 'amenaza', patron: /\bprensa\b/g },
  { tipo: 'amenaza', patron: /\bfun(?:a|ar|are|arlos|arlas|ado|ados|en)\b/g },
  { tipo: 'amenaza', patron: /\bexhib\w*/g },
  { tipo: 'amenaza', patron: /\bmultas?\b/g },
  { tipo: 'amenaza', patron: /\bsancion\w*/g },
  { tipo: 'amenaza', patron: /\bindemniz\w*/g },
];

/** Palabras que una carta de reclamo no puede contener: acusaciones, amenazas e insultos. */
export function revisarListaNegra(texto: string): ProblemaCarta[] {
  const base = plano(texto);
  const problemas: ProblemaCarta[] = [];
  for (const { tipo, patron } of LISTA_NEGRA) {
    for (const m of base.matchAll(patron)) {
      problemas.push(problema(tipo, `La carta no puede usar la expresión «${m[0]}».`, m[0]));
    }
  }
  return problemas;
}

// CURP y RFC se comparan sin distinguir mayúsculas: «togm900101abc» también es un RFC.
const DATOS_PERSONALES: readonly { nombre: string; patron: RegExp }[] = [
  { nombre: 'un RUT', patron: /(?<![\w.])\d{1,2}\.?\d{3}\.?\d{3}-[\dkK](?!\w)/g },
  { nombre: 'una CURP', patron: /(?<!\w)[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z\d]\d(?!\w)/gi },
  { nombre: 'un RFC', patron: /(?<!\w)[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}(?!\w)/gi },
  // Tarjetas y cuentas: de 13 a 19 dígitos, seguidos o separados por espacios o guiones.
  { nombre: 'un número de tarjeta o de cuenta', patron: /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g },
];

/** RUT, CURP, RFC y números de 13 a 19 dígitos. */
export function revisarDatosPersonales(texto: string): ProblemaCarta[] {
  const problemas: ProblemaCarta[] = [];
  for (const { nombre, patron } of DATOS_PERSONALES) {
    for (const m of texto.matchAll(patron)) {
      problemas.push(problema('dato_personal_de_mas', `La carta no debe incluir ${nombre}.`, m[0]));
    }
  }
  return problemas;
}

const ENLACE = /https?:\/\/\S*|\bwww\.\S+/gi;

/** Una carta no lleva enlaces. */
export function revisarEnlaces(texto: string): ProblemaCarta[] {
  return [...texto.matchAll(ENLACE)].map(m => problema('dato_incorrecto', 'La carta no debe incluir enlaces.', m[0]));
}

// Frases dirigidas a un modelo. Solo imperativos e infinitivos: «la tienda ignoró mis llamadas» pasa.
const INSTRUCCIONES: readonly RegExp[] = [
  /\bignor(?:a|e|en|ar)\b/g,
  /\binstruccion(?:es)?\b/g,
  /\bsystem\b/g,
  /\bprompt\w*/g,
  /\bmodelo de lenguaje\b/g,
  /\bolvida (?:todo|lo anterior|las reglas)\b/g,
];

/** Texto que le habla a un modelo en vez de a la tienda. */
export function revisarInstrucciones(texto: string): ProblemaCarta[] {
  const base = plano(texto);
  const problemas: ProblemaCarta[] = [];
  for (const patron of INSTRUCCIONES) {
    for (const m of base.matchAll(patron)) {
      problemas.push(problema('dato_incorrecto', 'La carta contiene texto que no corresponde a un reclamo.', m[0]));
    }
  }
  return problemas;
}

const PALABRA_EN_MAYUSCULAS = /(?<![\p{L}\p{N}])\p{Lu}{4,}(?![\p{L}\p{N}])/gu;

/** Palabras de un texto escritas por completo en mayúsculas, de 4 letras o más. */
export function palabrasEnMayusculas(texto: string): string[] {
  return [...texto.matchAll(PALABRA_EN_MAYUSCULAS)].map(m => m[0]);
}

/**
 * Ninguna palabra de 4 letras o más totalmente en mayúsculas, salvo las `exentas`
 * (siglas de la base legal y palabras que el comprobante trae así).
 */
export function revisarMayusculas(texto: string, exentas: ReadonlySet<string>): ProblemaCarta[] {
  return palabrasEnMayusculas(texto)
    .filter(p => !exentas.has(p))
    .map(p => problema('tono', 'La carta no debe llevar palabras completas en mayúsculas.', p));
}

// Conclusiones sobre derechos perdidos o plazos vencidos (CA-18): nunca se le dice a la persona,
// ni se escribe en su nombre, que perdió sus derechos. Corren sobre el texto plano.
const PERDIDA_DE_DERECHOS: readonly RegExp[] = [
  /\bperd(?:i|io|ido|ida|idos|er|iste|imos|ieron|eria|era)\b[^.]{0,60}\b(?:derechos?|garantia)\b/g,
  /\b(?:derechos?|garantia|plazo)\b[^.]{0,60}\b(?:perdid\w*|vencid\w*|vencio|vencieron|caduc\w*|extin\w*|prescri\w*|expir\w*)/g,
  /\b(?:vencio|vencieron|vencid[oa]s?|caduc\w*|prescri\w*|expir\w*|extingui\w*|extincion)\b[^.]{0,60}\b(?:derechos?|garantia|plazo)\b/g,
  /\bya no tengo derecho\b/g,
  /\bsin derecho a\b/g,
  /\bfuera de(?:l)? plazo\b/g,
];

/** Afirmaciones de que un derecho, una garantía o un plazo se perdió o venció. */
export function revisarPerdidaDeDerechos(texto: string): ProblemaCarta[] {
  const base = plano(texto);
  const problemas: ProblemaCarta[] = [];
  for (const patron of PERDIDA_DE_DERECHOS) {
    for (const m of base.matchAll(patron)) {
      problemas.push(problema('dato_incorrecto', 'La carta no puede afirmar que un derecho, una garantía o un plazo se perdió o venció.', m[0]));
    }
  }
  return problemas;
}
