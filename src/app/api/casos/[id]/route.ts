import { ErrorReclamo, type CasoConEventos } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { obtenerEnv } from '@/lib/env';
import { obtenerModuloTipo } from '@/services/tipos';
import { json, manejar } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

// GET /api/casos/:id?desde=<seq> — lectura para el sondeo.
export function GET(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({}, async () => {
    const { id } = await params;
    const { servicios } = obtenerContenedor();
    const desdeTexto = new URL(peticion.url).searchParams.get('desde');
    const desde = desdeTexto === null ? 0 : Number(desdeTexto);
    if (!Number.isInteger(desde) || desde < 0) throw new ErrorReclamo('DATOS_INVALIDOS');

    // `leer` aplica la transición perezosa a toca_seguimiento.
    const caso = await servicios.casos.leer(id);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
    const eventos = await servicios.casos.leerEventos(id, desde);
    const ahora = servicios.ahora();
    // Lo que anuncia la pantalla de aprobación: la misma regla con la que aprobarYEnviar programa el aviso.
    const env = obtenerEnv();
    const seguimientoPrevisto = caso.estado === 'listo_para_aprobar'
      ? obtenerModuloTipo(caso.tipo).avisos(caso, { ahora, enviadoEn: ahora.toISOString(),
        urlBase: env.NEXT_PUBLIC_BASE_URL, segundosSeguimiento: env.FOLLOWUP_SECONDS }).programadoPara.toISOString()
      : null;
    return json({ caso, eventos, ahora: ahora.toISOString(), seguimientoPrevisto } satisfies CasoConEventos);
  });
}
