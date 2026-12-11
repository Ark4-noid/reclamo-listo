import { ErrorReclamo, EventoCaso, type Caso, type EventoNuevo } from '@/contracts';
import type { CambiosCorrida, EventoProgreso } from './contrato';

const CAMPOS = new Set(['pais', 'relato', 'boleta', 'hechos', 'derecho', 'normas', 'canal', 'carta',
  'revision', 'escalamiento', 'plazos', 'clasificacion', 'vuelo', 'cobro', 'tipo']);
const PROGRESO = new Set(['agente.inicio', 'agente.paso', 'agente.resultado', 'agente.mensaje', 'agente.error']);

export function cambiosDeModulo(cambios: CambiosCorrida, tipo: Caso['tipo']): CambiosCorrida {
  if (!cambios || typeof cambios !== 'object' || Array.isArray(cambios)
    || Object.keys(cambios).some(c => !CAMPOS.has(c))
    || ('tipo' in cambios && !(tipo === 'plazos' && cambios.tipo === 'retracto'))) throw new ErrorReclamo('DATOS_INVALIDOS');
  return structuredClone(cambios);
}

export function eventoDeModulo(evento: EventoProgreso): EventoProgreso {
  if (!evento || !PROGRESO.has(evento.tipo)) throw new ErrorReclamo('DATOS_INVALIDOS');
  const validado = EventoCaso.safeParse({ ...evento, seq: 0, ts: '2000-01-01T00:00:00.000Z', runId: 'validacion' });
  if (!validado.success) throw new ErrorReclamo('DATOS_INVALIDOS');
  const { seq, ts, runId, ...limpio } = validado.data;
  void seq; void ts; void runId;
  return limpio as Extract<EventoNuevo, { tipo: `agente.${string}` }>;
}
