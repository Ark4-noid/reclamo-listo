import { ErrorReclamo } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { json, manejar } from '@/lib/http';
import { conCabecerasPrivadas, leerVistaPlazos } from '@/services/plazos/lectura';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

// GET /api/plazos/:id — lectura pura del agregado durable (R2, R8). No escribe ni transiciona nada.
// Inexistente, vencido o con la bandera apagada: el mismo 404. Siempre noindex y no-referrer.
export async function GET(_peticion: Request, { params }: Parametros): Promise<Response> {
  return conCabecerasPrivadas(await manejar({}, async () => {
    const { id } = await params;
    const { servicios } = obtenerContenedor();
    const vista = await leerVistaPlazos(id, { casos: servicios.casos, ahora: servicios.ahora() });
    if (!vista) throw new ErrorReclamo('CASO_NO_EXISTE');
    return json(vista);
  }));
}
