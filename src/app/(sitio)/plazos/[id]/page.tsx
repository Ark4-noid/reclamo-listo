import { notFound } from 'next/navigation';
import { VistaPlazosGuardados } from '@/components/plazos/VistaPlazosGuardados';
import { plazosActivos } from '@/lib/env';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

// `/plazos/:id`: tus plazos guardados (R8). Con PLAZOS apagada no existe (EV-71).
export default async function PaginaPlazos({ params }: Props) {
  if (!plazosActivos()) notFound();
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 pt-6 pb-10 md:px-6 lg:px-8 lg:pt-8">
      <VistaPlazosGuardados id={id} />
    </main>
  );
}
