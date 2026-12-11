import type { Metadata } from 'next';
import { PantallaMisCasos } from '@/components/misCasos/PantallaMisCasos';
import { misEnlacesActivos } from '@/lib/env';

// CORREO_PEPPER se lee en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mis casos · Reclamo Listo',
  robots: { index: false, follow: false },
};

export default function PaginaMisCasos() {
  return <PantallaMisCasos enlacesActivos={misEnlacesActivos()} />;
}
