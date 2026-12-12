import type { Metadata } from 'next';
import { PuertaEntrada } from '@/components/entrada/PuertaEntrada';

// Las banderas se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'La app · Reclamo Listo' };

/** La aplicación sin las secciones de la landing: saludo, la misma entrada que `/` y el acceso a «Mis casos». */
export default function PaginaApp() {
  return <PuertaEntrada variante="app" />;
}
