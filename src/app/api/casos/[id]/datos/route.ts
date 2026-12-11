import { after } from 'next/server';
import { CompletarDatosPeticion, ErrorReclamo } from '@/contracts';
import { obtenerEnv } from '@/lib/env';
import { json } from '@/lib/http';
import { ipDePlataforma, leerJsonAcotado, manejarEntrada } from '@/services/entradas/http';
import { obtenerEntradas } from '@/services/entradas/runtime';
import { prepararProcesamiento } from '@/services/entradas/procesar';

export const runtime = 'nodejs';
export const maxDuration = 300;
type Parametros = { params: Promise<{ id: string }> };

export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejarEntrada(async () => {
    const { id } = await params;
    const { completarDatos, limites, contenedor } = obtenerEntradas();
    if (!await limites.permitir(ipDePlataforma(peticion), 'procesar')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const { respuestas, versionEsperada } = CompletarDatosPeticion.parse(await leerJsonAcotado(peticion, 16_384));
    if (respuestas.pais && !obtenerEnv().PAISES_HABILITADOS.includes(respuestas.pais)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
    const respuesta = await completarDatos(id, respuestas, versionEsperada);
    const trabajo = await prepararProcesamiento(contenedor, {
      tipo: respuesta.caso.tipo === 'defecto' ? 'reclamo' : respuesta.caso.tipo,
      id, url: `/caso/${id}`,
    });
    if (trabajo) {
      after(trabajo);
      respuesta.caso = await contenedor.servicios.casos.leer(id) ?? respuesta.caso;
    }
    return json(respuesta);
  });
}
