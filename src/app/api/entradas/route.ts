import { CrearEntradaPeticion, ErrorReclamo, MAX_BYTES_BOLETA, MimeBoleta, type CrearEntradaRespuesta } from '@/contracts';
import { json } from '@/lib/http';
import { ipDePlataforma, leerFormulario, manejarEntrada, textoOpcional } from '@/services/entradas/http';
import { obtenerEntradas } from '@/services/entradas/runtime';

export const runtime = 'nodejs';
export const maxDuration = 15;

export function POST(peticion: Request): Promise<Response> {
  return manejarEntrada(async () => {
    const { entradas, limites } = obtenerEntradas();
    if (!await limites.permitir(ipDePlataforma(peticion), 'crear')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const formulario = await leerFormulario(peticion);
    const foto = formulario.get('foto');
    if (!(foto instanceof File) || foto.size === 0) throw new ErrorReclamo('DATOS_INVALIDOS');
    if (foto.size > MAX_BYTES_BOLETA) throw new ErrorReclamo('ARCHIVO_GRANDE');
    const mime = MimeBoleta.parse(foto.type);
    const { foto: archivo, zonaHoraria } = CrearEntradaPeticion.parse({
      foto: { mime, bytes: new Uint8Array(await foto.arrayBuffer()) }, zonaHoraria: textoOpcional(formulario, 'zonaHoraria'),
    });
    const respuesta: CrearEntradaRespuesta = await entradas.crear(
      archivo, foto.name, zonaHoraria,
    );
    return json(respuesta, 201);
  });
}
