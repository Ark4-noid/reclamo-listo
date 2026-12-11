'use client';

import type { ReactNode } from 'react';
import { MarcoSitio } from '@/components/marco/MarcoSitio';
import { useCasosGuardados } from './useCasosGuardados';

/** El marco de C1 con el contador de «Mis casos» de este navegador. El contenido sigue siendo del servidor. */
export function MarcoConCasos({ children }: { children: ReactNode }) {
  const casos = useCasosGuardados();
  return <MarcoSitio casos={casos?.length}>{children}</MarcoSitio>;
}
