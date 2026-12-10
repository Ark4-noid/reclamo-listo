import {
  CrearCasoCampos, ErrorReclamo, MAX_BYTES_AUDIO, MAX_BYTES_BOLETA, MAX_BYTES_CUERPO, MimeAudio, MimeBoleta,
  type CrearCasoRespuesta,
} from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { ipDe, json, manejar } from '@/lib/http';
import { paisActivo } from '@/lib/paises';

export const runtime = 'nodejs';

function archivo(valor: FormDataEntryValue | null): File | null {
  return valor instanceof File && valor.size > 0 ? valor : null;
}

function texto(valor: FormDataEntryValue | null): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

// POST /api/casos — crea el caso (multipart/form-data).
export function POST(peticion: Request): Promise<Response> {
  return manejar({ escribe: true }, async () => {
    const { servicios } = obtenerContenedor();
    if (!(await servicios.limites.permitir(ipDe(peticion), 'crear'))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    if (Number(peticion.headers.get('content-length') ?? 0) > MAX_BYTES_CUERPO) throw new ErrorReclamo('ARCHIVO_GRANDE');

    let formulario: FormData;
    try {
      formulario = await peticion.formData();
    } catch {
      throw new ErrorReclamo('DATOS_INVALIDOS');
    }

    const campos = CrearCasoCampos.parse({
      nombre: formulario.get('nombre'),
      correo: texto(formulario.get('correo'))?.trim(),
      pais: formulario.get('pais'),
      relato: texto(formulario.get('relato')),
    });
    const boleta = archivo(formulario.get('boleta'));
    const audio = archivo(formulario.get('audio'));
    if (!paisActivo(campos.pais) || !boleta || (campos.relato === null && !audio)) throw new ErrorReclamo('DATOS_INVALIDOS');

    // El navegador puede agregar parámetros al tipo ('audio/webm;codecs=opus').
    const mimeBoleta = MimeBoleta.parse(boleta.type.split(';')[0]);
    const mimeAudio = audio ? MimeAudio.parse(audio.type.split(';')[0]) : null;
    if (boleta.size > MAX_BYTES_BOLETA || (audio && audio.size > MAX_BYTES_AUDIO)) throw new ErrorReclamo('ARCHIVO_GRANDE');

    const caso = await servicios.casos.crear({
      persona: { nombre: campos.nombre, correo: campos.correo },
      pais: campos.pais,
      relatoEscrito: campos.relato,
      boleta: { mime: mimeBoleta, bytes: new Uint8Array(await boleta.arrayBuffer()) },
      audio: audio && mimeAudio ? { mime: mimeAudio, bytes: new Uint8Array(await audio.arrayBuffer()) } : null,
    });
    return json({ id: caso.id } satisfies CrearCasoRespuesta, 201);
  });
}
