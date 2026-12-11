// Llamadas de la entrada única (docs/spec/v2/01-flujo.md §2.2 y §2.4). Las rutas son del corte C2a.
import type { CrearEntradaRespuesta, IniciarEntradaRespuesta, Pais } from '@/contracts';
import { pedir } from '../clienteApi';

/** Zona horaria del navegador: el servidor la usa si el documento no dice el país. */
function zonaHoraria(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

export function crearEntrada(foto: File, signal?: AbortSignal): Promise<CrearEntradaRespuesta> {
  const datos = new FormData();
  datos.set('foto', foto, foto.name);
  const zona = zonaHoraria();
  if (zona) datos.set('zonaHoraria', zona);
  return pedir<CrearEntradaRespuesta>('/api/entradas', { method: 'POST', body: datos, signal });
}

export type DatosIniciar = {
  relato?: string;
  audio?: File;
  tipoElegido?: string;
  modo?: 'plazos';
  /** País corregido por la persona («Compré en México»). La API lo valida contra PAISES_HABILITADOS. */
  pais?: Pais;
};

export function iniciarEntrada(id: string, d: DatosIniciar): Promise<IniciarEntradaRespuesta> {
  const datos = new FormData();
  if (d.relato) datos.set('relato', d.relato);
  if (d.audio) datos.set('audio', d.audio, d.audio.name);
  if (d.tipoElegido) datos.set('tipoElegido', d.tipoElegido);
  if (d.modo) datos.set('modo', d.modo);
  if (d.pais) datos.set('pais', d.pais);
  return pedir<IniciarEntradaRespuesta>(`/api/entradas/${encodeURIComponent(id)}/iniciar`, { method: 'POST', body: datos });
}
