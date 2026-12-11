import { ContactoSuscripcionPeticion, ErrorReclamo, type ContactoSuscripcionRespuesta } from '@/contracts';
import { json } from '@/lib/http';
import { ipDePlataforma, leerJsonAcotado, manejarEntrada } from '@/services/entradas/http';
import { obtenerEntradas } from '@/services/entradas/runtime';

export const runtime = 'nodejs';
export const maxDuration = 60;
type Parametros = { params: Promise<{ id: string }> };

export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejarEntrada(async () => {
    const { id } = await params;
    const { contacto, limites } = obtenerEntradas();
    if (!contacto) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    if (!await limites.permitir(ipDePlataforma(peticion), 'aprobar')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const datos = ContactoSuscripcionPeticion.parse(await leerJsonAcotado(peticion, 1_024));
    const respuesta: ContactoSuscripcionRespuesta = { suscripcion: await contacto(id, datos) };
    return json(respuesta);
  });
}
