import { after } from 'next/server';
import {
  ArchivoAudio, ErrorReclamo, IniciarEntradaCampos, MAX_BYTES_AUDIO, RELATO_MIN,
} from '@/contracts';
import { json } from '@/lib/http';
import { ConfirmacionPendiente, errorEntrada, ipDePlataforma, leerFormulario, manejarEntrada, textoOpcional } from '@/services/entradas/http';
import { validarAudio } from '@/services/entradas/archivos';
import { prepararProcesamiento } from '@/services/entradas/procesar';
import { obtenerEntradas } from '@/services/entradas/runtime';

export const runtime = 'nodejs';
export const maxDuration = 300;
type Parametros = { params: Promise<{ id: string }> };

export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejarEntrada(async () => {
    const { id } = await params;
    const { entradas, limites, contenedor, repo } = obtenerEntradas();
    const anterior = await repo.resultado(id);
    if (anterior) {
      const trabajo = await prepararProcesamiento(contenedor, anterior);
      if (trabajo) after(trabajo);
      return json(anterior);
    }
    const ip = ipDePlataforma(peticion);
    if (!await limites.permitir(ip, 'procesar')) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const formulario = await leerFormulario(peticion);
    const relato = textoOpcional(formulario, 'relato');
    if (relato && relato.length < RELATO_MIN) return errorEntrada('RELATO_VACIO', 422);
    const datos = IniciarEntradaCampos.parse({
      pais: textoOpcional(formulario, 'pais'),
      relato, tipoElegido: textoOpcional(formulario, 'tipoElegido'), modo: textoOpcional(formulario, 'modo'),
    });
    const archivo = formulario.get('audio');
    if (archivo !== null && (!(archivo instanceof File) || archivo.size === 0)) throw new ErrorReclamo('DATOS_INVALIDOS');
    if (archivo instanceof File && archivo.size > MAX_BYTES_AUDIO) throw new ErrorReclamo('ARCHIVO_GRANDE');
    const bytesAudio = archivo instanceof File ? new Uint8Array(await archivo.arrayBuffer()) : undefined;
    const audio = archivo instanceof File && bytesAudio ? ArchivoAudio.parse({
      mime: validarAudio(bytesAudio, archivo.type), bytes: bytesAudio,
    }) : undefined;
    try {
      const { resultado, creado } = await entradas.iniciar(id, { ...datos, ...(audio ? { audio } : {}) }, ip);
      const trabajo = await prepararProcesamiento(contenedor, resultado);
      if (trabajo) after(trabajo);
      return json(resultado, creado ? 201 : 200);
    } catch (e) {
      if (e instanceof ConfirmacionPendiente) return errorEntrada('DATOS_INVALIDOS', 422, 'Confirma qué documento es.');
      if (e instanceof ErrorReclamo && e.codigo === 'RELATO_VACIO') return errorEntrada('RELATO_VACIO', 422);
      throw e;
    }
  });
}
