import type { ReactNode } from 'react';
import { MarcoConCasos } from '@/components/misCasos/MarcoConCasos';

// Marco común de la app: encabezado y pie en todas las páginas del sitio.
// MarcoConCasos es el MarcoSitio de C1 con el contador de «Mis casos» de este navegador (C5).
export default function LayoutSitio({ children }: { children: ReactNode }) {
  return <MarcoConCasos>{children}</MarcoConCasos>;
}
