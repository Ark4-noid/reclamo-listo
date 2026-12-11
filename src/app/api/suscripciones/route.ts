import {
  CrearSuscripcionCampos, ErrorReclamo, MAX_BYTES_CAPTURA, MAX_BYTES_CUERPO, MimeBoleta,
  type CrearSuscripcionRespuesta,
} from '@/contracts';
import { ipDe, json } from '@/lib/http';
import { conModulo } from './comun';

export const runtime = 'nodejs';

// POST /api/suscripciones — registra la suscripción (multipart/form-data: nombre, correo, captura).
export function POST(peticion: Request): Promise<Response> {
  return conModulo({ escribe: true }, async ({ servicios }) => {
    if (!(await servicios.limites.permitir(ipDe(peticion), 'crear'))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    if (Number(peticion.headers.get('content-length') ?? 0) > MAX_BYTES_CUERPO) throw new ErrorReclamo('ARCHIVO_GRANDE');

    let formulario: FormData;
    try {
      formulario = await peticion.formData();
    } catch {
      throw new ErrorReclamo('DATOS_INVALIDOS');
    }

    const correo = formulario.get('correo');
    const campos = CrearSuscripcionCampos.parse({
      nombre: formulario.get('nombre'),
      correo: typeof correo === 'string' ? correo.trim() : correo,
    });
    const captura = formulario.get('captura');
    if (!(captura instanceof File) || captura.size === 0) throw new ErrorReclamo('DATOS_INVALIDOS');
    // El navegador puede agregar parámetros al tipo.
    const mime = MimeBoleta.parse(captura.type.split(';')[0]);
    if (captura.size > MAX_BYTES_CAPTURA) throw new ErrorReclamo('ARCHIVO_GRANDE');

    const suscripcion = await servicios.suscripciones.crear({
      persona: { nombre: campos.nombre, correo: campos.correo },
      captura: { mime, bytes: new Uint8Array(await captura.arrayBuffer()) },
    });
    return json({ id: suscripcion.id } satisfies CrearSuscripcionRespuesta, 201);
  });
}
