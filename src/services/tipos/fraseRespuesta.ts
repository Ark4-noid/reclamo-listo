// Qué pasó con el reclamo cuando la persona escala (QA del 12-12, N1). La queja ante la autoridad no puede
// afirmar un hecho falso: «no he recibido respuesta» solo se escribe si de verdad no respondieron.
// Las plantillas de todos los tipos cierran la frase del envío con `conRespuestaEmpresa`; si después la persona
// dice que sí le respondieron, `escalamientoTrasEnvio` cambia ese cierre por `fraseNoSirve`.
import type { Caso } from '@/contracts';

export const SIN_RESPUESTA = ' y no he recibido respuesta.';

/** «La empresa me respondió, pero su respuesta no resuelve el problema.» */
export function fraseNoSirve(quien = 'La empresa'): string {
  return `${quien} me respondió, pero su respuesta no resuelve el problema.`;
}

/**
 * Cierra la frase «El … envié un reclamo por escrito a la empresa» como se sabe al procesar: aún sin respuesta.
 * `frase` va sin punto final.
 */
export function conRespuestaEmpresa(frase: string): string {
  return `${frase}${SIN_RESPUESTA}`;
}

/** Texto de «Mis casos» para un caso escalado: dice por qué se escaló, sin afirmar que no hubo respuesta si la hubo. */
export function textoEscalado(caso: Pick<Caso, 'seguimiento'>): string {
  return caso.seguimiento?.respuesta === 'no_sirve'
    ? 'La respuesta no te sirvió. Siguiente paso preparado'
    : 'Sin respuesta. Siguiente paso preparado';
}
