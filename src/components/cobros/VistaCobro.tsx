'use client';

import type { Caso, Fecha } from '@/contracts';
import { AprobacionCobro } from './AprobacionCobro';
import { PreguntasCobro } from './PreguntasCobro';

type Props = { caso: Caso; hoy: Fecha; alCambiar: () => void };

export function VistaCobro({ caso, hoy, alCambiar }: Props) {
  return caso.estado === 'listo_para_aprobar'
    ? <AprobacionCobro caso={caso} hoy={hoy} alCambiar={alCambiar} />
    : <PreguntasCobro caso={caso} alEnviar={alCambiar} />;
}
