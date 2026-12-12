// Qué pantalla de `/caso/[id]` se ve y cómo la presenta el subencabezado: chip de estado y paso de la barra.
// Es solo presentación: el estado lo decide el servidor y `useCaso` no cambia.
import type { Caso } from '@/contracts';
import type { EstadoChip } from '@/components/ui/ChipEstado';

export type VistaCaso =
  | 'cargando'
  | 'equipo'
  | 'aprobacion'
  | 'enviado'
  | 'seguimiento'
  | 'escalado'
  | 'resuelto'
  | 'error';

type Entrada = {
  caso: Pick<Caso, 'estado'> | null;
  hayError: boolean;
  /** «¿Ya te respondieron?»: la persona pidió la pregunta de seguimiento antes de la fecha. */
  quiereResponder: boolean;
};

export function vistaDelCaso({ caso, hayError, quiereResponder }: Entrada): VistaCaso {
  if (hayError) return 'error';
  if (!caso) return 'cargando';
  switch (caso.estado) {
    case 'recibido':
    case 'procesando':
      return 'equipo';
    case 'listo_para_aprobar':
      return 'aprobacion';
    case 'enviado':
      return quiereResponder ? 'seguimiento' : 'enviado';
    case 'toca_seguimiento':
      return 'seguimiento';
    case 'escalado':
      return 'escalado';
    case 'resuelto':
      return 'resuelto';
    default:
      return 'equipo';
  }
}

/** Chip del subencabezado. Siempre ícono y palabra (lo pone `ChipEstado`). Sin caso todavía, sin chip. */
export const CHIP_DE_VISTA: Readonly<Record<VistaCaso, EstadoChip | null>> = {
  cargando: null,
  equipo: 'preparacion',
  aprobacion: 'te-toca',
  enviado: 'enviado',
  seguimiento: 'te-toca',
  escalado: 'te-toca',
  resuelto: 'resuelto',
  error: 'problema',
};

/**
 * Chip que muestra el subencabezado. `esperaPersona`: la corrida se detuvo a preguntarle algo a la persona
 * (por ejemplo, cuál cobro reclama). El servidor guarda esa pausa como un error con pregunta, pero para la
 * persona es un paso normal: «Te toca a ti», no «Con un problema» (QA del 12-12, B3).
 */
export function chipDelCaso(vista: VistaCaso, esperaPersona: boolean): EstadoChip | null {
  if (esperaPersona && (vista === 'error' || vista === 'equipo')) return 'te-toca';
  return CHIP_DE_VISTA[vista];
}

/** Paso de la barra (0 a 3: Contar · El equipo trabaja · Tú apruebas · Enviado) y si ya terminó. */
export function pasoDeVista(vista: VistaCaso): { actual: number; completo: boolean } {
  switch (vista) {
    case 'aprobacion':
      return { actual: 2, completo: false };
    case 'enviado':
    case 'seguimiento':
    case 'escalado':
    case 'resuelto':
      return { actual: 3, completo: true };
    default:
      return { actual: 1, completo: false };
  }
}
