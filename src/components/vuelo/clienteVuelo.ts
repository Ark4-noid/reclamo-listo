// Envío de las respuestas de un vuelo (R17): una sola petición con todo lo que faltaba.
import type { Caso, RespuestasDatos } from '@/contracts';
import { pedir } from '../clienteApi';

/** POST /api/casos/:id/datos. No consume corridas; la corrida parte cuando los datos están completos. */
export function enviarDatosVuelo(id: string, respuestas: RespuestasDatos, versionEsperada: number): Promise<{ caso: Caso }> {
  return pedir<{ caso: Caso }>(`/api/casos/${encodeURIComponent(id)}/datos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ respuestas, versionEsperada }),
  });
}
