import type { ReactNode } from 'react';
import type { Caso } from '@/contracts';
import { BloquePlazos } from './BloquePlazos';
import { plazosEnAprobacion } from './plazosAprobacion';

/** Ranura `contenidoTipo` de la aprobación para el corte C7. Sin plazos que mostrar, `undefined`. */
export function contenidoPlazos(caso: Pick<Caso, 'plazos'>, activa: boolean): ReactNode | undefined {
  const plazos = plazosEnAprobacion(caso, activa);
  return plazos ? <BloquePlazos plazos={plazos} /> : undefined;
}
