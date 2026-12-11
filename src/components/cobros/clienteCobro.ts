// Llamadas de la interfaz de cobros a las rutas comunes: completar datos (R17) y aprobar con persona (R5).
import type { AprobarRespuesta, Caso, Persona, RespuestasDatos } from '@/contracts';
import { pedir } from '@/components/clienteApi';

export function completarDatosCobro(id: string, respuestas: RespuestasDatos, versionEsperada: number): Promise<{ caso: Caso }> {
  return pedir<{ caso: Caso }>(`/api/casos/${encodeURIComponent(id)}/datos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ respuestas, versionEsperada }),
  });
}

export function aprobarCobro(id: string, cartaVersion: number, persona: Persona | null): Promise<AprobarRespuesta> {
  return pedir<AprobarRespuesta>(`/api/casos/${encodeURIComponent(id)}/aprobar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(persona ? { cartaVersion, persona } : { cartaVersion }),
  });
}
