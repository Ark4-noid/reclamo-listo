import { ESTADOS_CON_CARTA, ErrorReclamo } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { manejar } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

function nombreArchivo(tienda: string | undefined): string {
  const limpio = (tienda ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `reclamo-${limpio || 'tienda'}.pdf`;
}

// GET /api/casos/:id/pdf — se genera cada vez; disponible desde listo_para_aprobar.
export function GET(_peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({}, async () => {
    const { id } = await params;
    const { servicios } = obtenerContenedor();
    const caso = await servicios.casos.leer(id);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
    if (!ESTADOS_CON_CARTA.includes(caso.estado)) throw new ErrorReclamo('ESTADO_INVALIDO');

    const bytes = await servicios.pdf.generar(caso);
    return new Response(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${nombreArchivo(caso.hechos?.tienda)}"`,
        'Cache-Control': 'no-store',
      },
    });
  });
}
