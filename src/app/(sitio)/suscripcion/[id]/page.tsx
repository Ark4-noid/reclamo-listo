import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RegistrarCaso } from '@/components/misCasos/RegistrarCaso';
import { PantallaSuscripcion } from '@/components/suscripcion/PantallaSuscripcion';
import { suscripcionesActivas } from '@/lib/env';

// SUSCRIPCIONES se lee en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

// Higiene de los enlaces (04 §3): noindex y sin Referer. Las cabeceras van en next.config.ts.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function PaginaSuscripcion({ params }: Props) {
  if (!suscripcionesActivas()) notFound();
  const { id } = await params;
  return (
    <>
      <RegistrarCaso tipo="suscripcion" id={id} />
      <PantallaSuscripcion id={id} />
    </>
  );
}
