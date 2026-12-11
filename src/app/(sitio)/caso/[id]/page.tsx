import type { Metadata } from 'next';
import { PantallaCaso } from '@/components/PantallaCaso';
import { RegistrarCaso } from '@/components/misCasos/RegistrarCaso';
import { plazosActivos } from '@/lib/env';

type Props = { params: Promise<{ id: string }> };

// Higiene de los enlaces (04 §3): noindex y sin Referer. Las cabeceras van en next.config.ts.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function PaginaCaso({ params }: Props) {
  const { id } = await params;
  return (
    <>
      <RegistrarCaso tipo="reclamo" id={id} />
      <PantallaCaso id={id} plazos={plazosActivos()} />
    </>
  );
}
