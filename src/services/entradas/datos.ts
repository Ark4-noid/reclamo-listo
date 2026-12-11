import type { Caso, RespuestasDatos } from '@/contracts';

/** C0b owns persistence, optimistic version checks, completeness and the independent budget. */
export type AcumularDatos = (id: string, respuestas: RespuestasDatos, versionEsperada: number) => Promise<Caso>;

export function crearCompletarDatos(acumularDatos: AcumularDatos) {
  return async (id: string, respuestas: RespuestasDatos, versionEsperada: number) => ({
    caso: await acumularDatos(id, respuestas, versionEsperada),
  });
}
