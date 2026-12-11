// Normas que cita un cobro según la vía (§3 y R14). Cada una lleva su fuente oficial.
import type { Cobro, NormaId, NormaVista } from '@/contracts';
import { BASE_MX } from '@/legal';
import { NORMAS_COBROS } from '@/legal/cobros';

export const NORMAS_VIA: Readonly<Record<Cobro['via'], readonly NormaId[]>> = {
  comercio: ['mx-art7'],
  banco: ['mx-ltosf23-plazo', 'mx-ltosf23-dictamen', 'mx-ltosf23-buro'],
};

/** Vista de una norma de cobros o de la base de México, con cita, resumen y fuente. */
export function normaVista(id: NormaId): NormaVista {
  const n = [...NORMAS_COBROS, ...BASE_MX].find(x => x.id === id);
  if (!n) throw new Error(`Falta la norma verificada ${id}`);
  return { id: n.id, cita: n.cita, resumen: n.resumen, fuenteUrl: n.fuenteUrl };
}

export function normasDeVia(via: Cobro['via']): NormaVista[] {
  return NORMAS_VIA[via].map(normaVista);
}
