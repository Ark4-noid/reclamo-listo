import type { ReactNode } from 'react';
import { MarcoSitio } from '@/components/marco/MarcoSitio';
import { misEnlacesActivos } from '@/lib/env';

// Marco común de la app: navegación y pie en todas las páginas del sitio.
export default function LayoutSitio({ children }: { children: ReactNode }) {
  return <MarcoSitio recuperarPorCorreo={misEnlacesActivos()}>{children}</MarcoSitio>;
}
