import type { Metadata } from 'next';
import { configEntradaServidor } from '@/components/entrada/configEntradaServidor';
import { PantallaGuia } from '@/components/guia/PantallaGuia';
import { misEnlacesActivos } from '@/lib/env';

// Las banderas se leen en cada visita: la guía describe solo los caminos encendidos.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Guía de uso · Reclamo Listo',
  description: 'Cómo usar Reclamo Listo: de la foto a la carta, la aprobación y el seguimiento.',
};

export default function PaginaGuia() {
  return <PantallaGuia config={{ ...configEntradaServidor(), recuperarPorCorreo: misEnlacesActivos() }} />;
}
