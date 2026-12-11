import { CrearEntradaPeticion, ErrorReclamo, MAX_BYTES_BOLETA, type CrearEntradaRespuesta } from '@/contracts';
import { json } from '@/lib/http';
import { ipDePlataforma, leerFormulario, manejarEntrada, textoOpcional, zonaIana } from '@/services/entradas/http';
import { validarFoto } from '@/services/entradas/archivos';
import { obtenerEntradas } from '@/services/entradas/runtime';

export const runtime = 'nodejs';
export const maxDuration = 15;

export function POST(peticion: Request): Promise<Response> {
  return manejarEntrada(async () => {
    const { entradas, limites } = obtenerEntradas();
    if (!await limites.permitir(ipDePlataforma(peticion), 'crear')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const formulario = await leerFormulario(peticion, MAX_BYTES_BOLETA + 16_384);
    const foto = formulario.get('foto');
    if (!(foto instanceof File) || foto.size === 0) throw new ErrorReclamo('DATOS_INVALIDOS');
    if (foto.size > MAX_BYTES_BOLETA) throw new ErrorReclamo('ARCHIVO_GRANDE');
    const bytes = new Uint8Array(await foto.arrayBuffer());
    const mime = validarFoto(bytes, foto.type);
    const { foto: archivo, zonaHoraria } = CrearEntradaPeticion.parse({
      foto: { mime, bytes }, zonaHoraria: zonaIana(textoOpcional(formulario, 'zonaHoraria')),
    });
    const respuesta: CrearEntradaRespuesta = await entradas.crear(
      archivo, foto.name, zonaHoraria,
    );
    return json(respuesta, 201);
  });
}
