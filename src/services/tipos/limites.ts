import { ErrorReclamo, EventoCaso, type Caso, type EventoNuevo } from '@/contracts';
import type { CambiosCorrida, EventoProgreso } from './contrato';

const CAMPOS = new Set(['pais', 'relato', 'boleta', 'hechos', 'derecho', 'normas', 'canal', 'carta',
  'revision', 'escalamiento', 'plazos', 'clasificacion', 'vuelo', 'cobro', 'tipo']);
const PROGRESO = new Set(['agente.inicio', 'agente.paso', 'agente.resultado', 'agente.mensaje', 'agente.error']);

export function cambiosDeModulo(cambios: CambiosCorrida, tipo: Caso['tipo']): CambiosCorrida {
  const copia = structuredClone(cambios);
  if (!copia || typeof copia !== 'object' || Array.isArray(copia)
    || Object.keys(copia).some(c => !CAMPOS.has(c))
    || ('tipo' in copia && !(tipo === 'plazos' && copia.tipo === 'retracto'))) throw new ErrorReclamo('DATOS_INVALIDOS');
  return copia;
}

export function eventoDeModulo(evento: EventoProgreso): EventoProgreso {
  const copia = structuredClone(evento);
  if (!copia || !PROGRESO.has(copia.tipo)) throw new ErrorReclamo('DATOS_INVALIDOS');
  const validado = EventoCaso.safeParse({ ...copia, seq: 0, ts: '2000-01-01T00:00:00.000Z', runId: 'validacion' });
  if (!validado.success) throw new ErrorReclamo('DATOS_INVALIDOS');
  const { seq, ts, runId, ...limpio } = validado.data;
  void seq; void ts; void runId;
  return limpio as Extract<EventoNuevo, { tipo: `agente.${string}` }>;
}
