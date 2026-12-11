import { AprobarPeticion, ErrorReclamo, type AprobarRespuesta } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { ipDe, json, manejar } from '@/lib/http';

export const runtime = 'nodejs';
export const maxDuration = 60;

type Parametros = { params: Promise<{ id: string }> };

// POST /api/casos/:id/aprobar — la única aprobación: genera el PDF, envía y programa el recordatorio.
export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({ escribe: true }, async () => {
    const { id } = await params;
    const { servicios, aprobarYEnviar } = obtenerContenedor();
    if (!(await servicios.limites.permitir(ipDe(peticion), 'aprobar'))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const { cartaVersion, persona } = AprobarPeticion.parse(await peticion.json());
    const respuesta: AprobarRespuesta = await aprobarYEnviar(id, cartaVersion, servicios, persona);
    return json(respuesta);
  });
}
