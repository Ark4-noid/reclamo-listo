import type { ReactNode } from 'react';
import { MarcoSitio } from '@/components/marco/MarcoSitio';

// Marco común de la app: encabezado y pie en todas las páginas del sitio.
export default function LayoutSitio({ children }: { children: ReactNode }) {
  return <MarcoSitio>{children}</MarcoSitio>;
}
