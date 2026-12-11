import { ErrorReclamo, type ResumenSuscripcion } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { obtenerEnvReal, usaFalsos } from '@/lib/env';
import { ipDe, json, manejar } from '@/lib/http';
import { crearLimiteLectura } from '@/services/limites';
import { crearAlmacenUpstash } from '@/services/redis/almacen';
import { resumenDeSuscripcion } from '@/services/resumenSuscripcion';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Parametros = { params: Promise<{ id: string }> };

// Mismo CORS que el resumen de casos: lectura anónima, sin cookies ni credenciales.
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

// Mismo límite que el resumen de casos (LIMITE_LECTURA_POR_MINUTO por IP), con su propio contador bajo `sus:`.
// Con servicios falsos no hay Redis: queda abierto, como los demás límites falsos.
const global = globalThis as typeof globalThis & { __reclamoListoLecturaSus?: (ip: string) => Promise<boolean> };
function limiteLectura(): (ip: string) => Promise<boolean> {
  if (usaFalsos()) return async () => true;
  if (!global.__reclamoListoLecturaSus) {
    const env = obtenerEnvReal();
    const almacen = crearAlmacenUpstash({ url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN });
    global.__reclamoListoLecturaSus = crearLimiteLectura(almacen, { prefijo: 'sus:' });
  }
  return global.__reclamoListoLecturaSus;
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

// GET /api/publico/suscripciones/:id — resumen estricto (10 R6): sin persona, correo, relato, carta ni tokens.
// Con SUSCRIPCIONES apagada el módulo no existe: 404.
export async function GET(peticion: Request, { params }: Parametros): Promise<Response> {
  return conCors(await manejar({}, async () => {
    const { id } = await params;
    if (!(await limiteLectura()(ipDe(peticion)))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    const modulo = obtenerContenedor().suscripciones;
    if (!modulo) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    // `leer` aplica la transición perezosa a toca_decidir, igual que la lectura normal.
    const suscripcion = await modulo.servicios.suscripciones.leer(id);
    if (!suscripcion) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    return json(resumenDeSuscripcion(suscripcion) satisfies ResumenSuscripcion);
  }));
}
