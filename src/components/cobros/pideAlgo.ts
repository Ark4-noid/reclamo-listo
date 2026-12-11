import type { Caso } from '@/contracts';
import { datosFaltantesCobro } from '@/services/tipos/cobro';

/** Códigos con los que la corrida de cobro se detiene a preguntar (§7). */
const PREGUNTAS = new Set(['COBRO_NO_ENCONTRADO', 'FALTA_RECONOCE_COMERCIO']);

/** El caso de cobro necesita una respuesta de la persona o su aprobación. */
export function cobroPideAlgo(caso: Caso | null): boolean {
  if (!caso || caso.tipo !== 'cobro') return false;
  if (caso.estado === 'listo_para_aprobar') return !!caso.cobro && !!caso.carta;
  return caso.estado === 'error' && !!caso.error && PREGUNTAS.has(caso.error.codigo) && datosFaltantesCobro(caso).length > 0;
}
