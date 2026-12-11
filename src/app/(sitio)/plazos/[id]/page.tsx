import { notFound } from 'next/navigation';
import { VistaPlazosGuardados } from '@/components/plazos/VistaPlazosGuardados';
import { plazosActivos } from '@/lib/env';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

// `/plazos/:id`: tus plazos guardados (R8). Con PLAZOS apagada no existe (EV-71).
export default async function PaginaPlazos({ params }: Props) {
  if (!plazosActivos()) notFound();
  const { id } = await params;
  return <VistaPlazosGuardados id={id} />;
}
