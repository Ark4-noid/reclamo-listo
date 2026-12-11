import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VistaPlazosGuardados } from '@/components/plazos/VistaPlazosGuardados';
import { obtenerContenedor } from '@/lib/container';
import { leerVistaPlazos } from '@/services/plazos/lectura';

export const dynamic = 'force-dynamic';

// Datos de una compra detrás de un enlace privado: no se indexa ni se filtra el enlace al salir.
export const metadata: Metadata = {
  title: 'Tus plazos',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

type Props = { params: Promise<{ id: string }> };

// `/plazos/:id`: tus plazos guardados (R8). Se leen en el servidor: inexistentes, vencidos o con
// PLAZOS apagada responden 404 (EV-71, EV-118). Al cliente llega solo la proyección pública.
export default async function PaginaPlazos({ params }: Props) {
  const { id } = await params;
  const { servicios } = obtenerContenedor();
  const vista = await leerVistaPlazos(id, { casos: servicios.casos, ahora: servicios.ahora() });
  if (!vista) notFound();
  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 pt-6 pb-10 md:px-6 lg:px-8 lg:pt-8">
      <VistaPlazosGuardados inicial={vista} />
    </main>
  );
}
