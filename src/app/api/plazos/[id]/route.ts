import { ErrorReclamo } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { avisosPlazosActivos, plazosActivos } from '@/lib/env';
import { json, manejar } from '@/lib/http';
import { vistaDeAgregado } from '@/services/plazos/vista';
import { segundosDemoDesdeEntorno } from '@/services/tipos/plazos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

const ID = /^[A-Za-z0-9_-]{21,128}$/;

// GET /api/plazos/:id — lectura pura del agregado durable (R2, R8). No escribe ni transiciona nada.
export function GET(_peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({}, async () => {
    if (!plazosActivos()) throw new ErrorReclamo('CASO_NO_EXISTE');
    const { id } = await params;
    if (!ID.test(id)) throw new ErrorReclamo('CASO_NO_EXISTE');
    const { servicios } = obtenerContenedor();
    const agregado = await servicios.casos.leerPlazos(id);
    if (!agregado) throw new ErrorReclamo('CASO_NO_EXISTE');
    const caso = await servicios.casos.leerSinEfectos(id);
    return json(vistaDeAgregado(agregado, {
      ahora: servicios.ahora(),
      casoVigente: caso !== null,
      avisosActivos: avisosPlazosActivos(),
      segundosDemo: segundosDemoDesdeEntorno(),
    }));
  });
}
