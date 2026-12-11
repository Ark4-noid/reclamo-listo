import { ErrorReclamo, type ResumenCaso } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { obtenerEnv, obtenerEnvReal, usaFalsos } from '@/lib/env';
import { ipDe, json, manejar } from '@/lib/http';
import { crearLimiteLecturaReal, resumenDeCaso } from '@/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

// El panel de Deska llama desde un marco aislado (`Origin: null`), sin cookies ni credenciales.
const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

function conCors(respuesta: Response): Response {
  for (const [nombre, valor] of Object.entries(CORS)) respuesta.headers.set(nombre, valor);
  return respuesta;
}

// Con servicios falsos no hay Redis: el límite queda abierto, como los demás límites falsos.
const global = globalThis as typeof globalThis & { __reclamoListoLectura?: (ip: string) => Promise<boolean> };
function limiteLectura(): (ip: string) => Promise<boolean> {
  if (usaFalsos()) return async () => true;
  global.__reclamoListoLectura ??= crearLimiteLecturaReal(obtenerEnvReal());
  return global.__reclamoListoLectura;
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

// GET /api/publico/casos/:id — resumen sin datos personales ni carta, para el panel de Deska.
export async function GET(peticion: Request, { params }: Parametros): Promise<Response> {
  return conCors(await manejar({}, async () => {
    const { id } = await params;
    if (!(await limiteLectura()(ipDe(peticion)))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    // `leer` aplica la transición perezosa a toca_seguimiento, igual que la lectura normal.
    const caso = await obtenerContenedor().servicios.casos.leer(id);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
    return json(resumenDeCaso(caso, obtenerEnv().NEXT_PUBLIC_BASE_URL) satisfies ResumenCaso);
  }));
}
