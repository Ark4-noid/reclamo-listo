import { DecidirPeticion, ErrorReclamo, type DecidirRespuesta } from '@/contracts';
import { ipDe, json } from '@/lib/http';
import { conModulo, type Parametros } from '../../comun';

export const runtime = 'nodejs';
export const maxDuration = 60;

// POST /api/suscripciones/:id/decidir — «Cancelar» o «Mantener». La única decisión de la persona.
export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return conModulo({ escribe: true }, async ({ servicios, decidir }) => {
    const { id } = await params;
    // `decidir` usa el contador `aprobar` de la instancia propia de límites (sus:limite:aprobar:…).
    if (!(await servicios.limites.permitir(ipDe(peticion), 'aprobar'))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const { decision } = DecidirPeticion.parse(await peticion.json());
    const respuesta: DecidirRespuesta = await decidir(id, decision, servicios);
    return json(respuesta);
  });
}
