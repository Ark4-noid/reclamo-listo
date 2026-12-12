import { SeguimientoPeticion, type SeguimientoRespuesta } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { json, manejar } from '@/lib/http';

export const runtime = 'nodejs';

type Parametros = { params: Promise<{ id: string }> };

// POST /api/casos/:id/seguimiento — «Sí, se resolvió», «No me han respondido» o «Me respondieron, pero no me sirve».
export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({ escribe: true }, async () => {
    const { id } = await params;
    const { servicios, responderSeguimiento } = obtenerContenedor();
    const { respuesta } = SeguimientoPeticion.parse(await peticion.json());
    const caso = await responderSeguimiento(id, respuesta, servicios);
    return json({ caso } satisfies SeguimientoRespuesta);
  });
}
