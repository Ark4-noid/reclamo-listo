import { after } from 'next/server';
import { CompletarDatosPeticion, ErrorReclamo } from '@/contracts';
import { obtenerEnv } from '@/lib/env';
import { json } from '@/lib/http';
import { ipDePlataforma, leerJsonAcotado, manejarEntrada } from '@/services/entradas/http';
import { obtenerEntradas } from '@/services/entradas/runtime';
import { prepararProcesamiento } from '@/services/entradas/procesar';
import { hoyEn } from '@/lib/fechas';
import { fechaVueloValida } from '@/services/vuelos/datos';

export const runtime = 'nodejs';
export const maxDuration = 300;
type Parametros = { params: Promise<{ id: string }> };

function datosInvalidos(campo: string): Response {
  return json({ error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa el dato indicado.', campo } }, 400);
}

export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejarEntrada(async () => {
    const { id } = await params;
    const { completarDatos, limites, contenedor } = obtenerEntradas();
    if (!await limites.permitir(ipDePlataforma(peticion), 'procesar')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    let entrada: unknown;
    try { entrada = await leerJsonAcotado(peticion, 16_384); }
    catch (error) {
      if (error instanceof SyntaxError || (error instanceof ErrorReclamo && error.codigo === 'DATOS_INVALIDOS')) return datosInvalidos('cuerpo');
      throw error;
    }
    const validada = CompletarDatosPeticion.safeParse(entrada);
    if (!validada.success) {
      const ruta = validada.error.issues[0]?.path ?? [];
      // Schema paths contain declared field names, not user values or unknown keys.
      const campo = ruta[0] === 'respuestas' ? (typeof ruta[1] === 'string' ? ruta[1] : 'respuestas')
        : ruta[0] === 'versionEsperada' ? 'versionEsperada' : 'cuerpo';
      return datosInvalidos(campo);
    }
    const { respuestas, versionEsperada } = validada.data;
    if (respuestas.pais && !obtenerEnv().PAISES_HABILITADOS.includes(respuestas.pais)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
    // C8: la fecha del vuelo se valida con el «hoy» del país del caso, antes de guardarla (no con el del navegador).
    if (respuestas.fechaVuelo !== undefined) {
      const caso = await contenedor.servicios.casos.leer(id);
      const hoy = hoyEn(respuestas.pais ?? caso?.pais ?? 'MX', contenedor.servicios.ahora());
      if (!fechaVueloValida(respuestas.fechaVuelo, hoy)) return datosInvalidos('fechaVuelo');
    }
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
