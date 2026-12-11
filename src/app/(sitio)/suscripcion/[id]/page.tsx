import { notFound } from 'next/navigation';
import { PantallaSuscripcion } from '@/components/suscripcion/PantallaSuscripcion';
import { suscripcionesActivas } from '@/lib/env';

// SUSCRIPCIONES se lee en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export default async function PaginaSuscripcion({ params }: Props) {
  if (!suscripcionesActivas()) notFound();
  const { id } = await params;
  return <PantallaSuscripcion id={id} />;
}
