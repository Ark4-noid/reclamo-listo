// Qué pasó con el reclamo cuando la persona escala (QA del 12-12, N1). La queja ante la autoridad no puede
// afirmar un hecho falso: «no he recibido respuesta» solo se escribe si de verdad no respondieron.
// Sin dependencias: lo usan las plantillas de escalamiento de todos los tipos.
import type { Caso, RespuestaEmpresa } from '@/contracts';

export const SIN_RESPUESTA = ' y no he recibido respuesta.';

/** «La empresa me respondió, pero su respuesta no resuelve el problema.» */
export function fraseNoSirve(quien = 'La empresa'): string {
  return `${quien} me respondió, pero su respuesta no resuelve el problema.`;
}

/**
 * Cierra la frase «El … envié un reclamo por escrito a la empresa» con lo que pasó.
 * `frase` va sin punto final; `quien` es el sujeto de la respuesta («La empresa», «La aerolínea»).
 */
export function conRespuestaEmpresa(frase: string, respuesta: RespuestaEmpresa = 'sin_respuesta', quien = 'La empresa'): string {
  return respuesta === 'no_sirve' ? `${frase}. ${fraseNoSirve(quien)}` : `${frase}${SIN_RESPUESTA}`;
}

/** Texto de «Mis casos» para un caso escalado: dice por qué se escaló, sin afirmar que no hubo respuesta si la hubo. */
export function textoEscalado(caso: Pick<Caso, 'seguimiento'>): string {
  return caso.seguimiento?.respuesta === 'no_sirve'
    ? 'La respuesta no te sirvió. Siguiente paso preparado'
    : 'Sin respuesta. Siguiente paso preparado';
}
