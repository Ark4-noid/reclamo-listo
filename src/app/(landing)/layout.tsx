import type { ReactNode } from 'react';
import { MarcoLanding } from '@/components/landing/MarcoLanding';

// La landing es un sitio de marketing: encabezado superior y pie, sin la barra lateral de la app.
export default function LayoutLanding({ children }: { children: ReactNode }) {
  return <MarcoLanding>{children}</MarcoLanding>;
}
