import { AccionPeticion, ErrorReclamo, httpDeError, mensajeError } from '@/contracts';
import { verificarAccion } from '@/lib/accion';
import { obtenerEnv } from '@/lib/env';
import { ipDe, json, manejar, respuestaError } from '@/lib/http';
import { confirmarAccion, opcionEfectiva, type ResultadoConfirmar } from '@/services/acciones/confirmar';
import { almacenAcciones, depsAcciones, secretoAcciones } from '@/services/acciones/entorno';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** 05 §5: 30 POST por IP por hora. */
const LIMITE_POR_HORA = 30;
/** Bytes del cuerpo: un token cabe de sobra. Se corta la lectura al pasarlo, sin confiar en Content-Length. */
const MAX_CUERPO = 2048;

const sinCuerpo = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

/** Orígenes propios: la URL base configurada y el origen al que llegó la petición (lo fija el navegador). */
function origenesPropios(peticion: Request): Set<string> {
  const propios = new Set([new URL(peticion.url).origin]);
  try {
    propios.add(new URL(obtenerEnv().NEXT_PUBLIC_BASE_URL).origin);
  } catch {
    // Sin URL base válida queda solo el origen de la petición.
  }
  return propios;
}

/**
 * La confirmación tiene que ser un acto de la persona en NUESTRA página. Se acepta solo JSON (un formulario
 * simple de otro sitio no puede mandarlo sin una consulta previa CORS que esta ruta no autoriza), con `Origin`
 * propio y, si el navegador la manda, `Sec-Fetch-Site: same-origin`. Todo lo demás: 403, sin tocar el almacén.
 */
function delMismoSitio(peticion: Request): boolean {
  const tipo = (peticion.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (tipo !== 'application/json') return false;
  const sitio = peticion.headers.get('sec-fetch-site');
  if (sitio !== null && sitio !== 'same-origin') return false;
  const origen = peticion.headers.get('origin');
  return origen !== null && origenesPropios(peticion).has(origen);
}

/** Lee el cuerpo por partes y corta en cuanto pasa de `MAX_CUERPO` bytes. */
async function leerCuerpo(peticion: Request): Promise<unknown> {
  if (!peticion.body) throw new ErrorReclamo('DATOS_INVALIDOS');
  const lector = peticion.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_CUERPO) {
      await lector.cancel().catch(() => undefined);
      throw new ErrorReclamo('DATOS_INVALIDOS');
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let desde = 0;
  for (const parte of partes) {
    bytes.set(parte, desde);
    desde += parte.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

async function dentroDelLimite(peticion: Request, ahora: Date): Promise<boolean> {
  const ip = ipDe(peticion).replace(/[^0-9a-zA-Z.:_-]/g, '').slice(0, 64) || 'desconocida';
  const hora = ahora.toISOString().slice(0, 13);
  const n = Number(await almacenAcciones().ejecutar('contar', [`limite:accion:ip:${ip}:${hora}`], ['3600']));
  return n <= LIMITE_POR_HORA;
}

function respuesta(r: ResultadoConfirmar): Response {
  if (r.resultado === 'hecho') return json({ destino: r.destino });
  if (r.resultado === 'en_curso') return respuestaError('EN_CURSO');
  return Response.json(
    { error: { codigo: 'YA_DECIDIDO', mensaje: mensajeError('YA_DECIDIDO') }, decision: r.decision, destino: r.destino },
    { status: httpDeError('YA_DECIDIDO'), headers: { 'Cache-Control': 'no-store' } },
  );
}

// POST /api/acciones { token, opcion? } — la ÚNICA vía por la que un botón de correo cambia algo.
// La página /a/[token] (GET) solo muestra; esto ocurre cuando la persona toca «Confirmar» en esa página.
export function POST(peticion: Request): Promise<Response> {
  const secreto = secretoAcciones();
  if (!secreto) return Promise.resolve(sinCuerpo(404)); // R9: sin secreto, la capacidad no existe.
  if (!delMismoSitio(peticion)) return Promise.resolve(sinCuerpo(403));

  return manejar({ escribe: true }, async () => {
    const deps = depsAcciones();
    const { token, opcion } = AccionPeticion.parse(await leerCuerpo(peticion));
    // R1, paso 1: firma, vencimiento y opción efectiva ANTES de cualquier lectura o escritura del almacén.
    // 400 TOKEN_INVALIDO, 410 TOKEN_VENCIDO o 400 DATOS_INVALIDOS.
    const carga = verificarAccion(token, secreto, deps.ahora());
    opcionEfectiva(carga, opcion);

    if (!await dentroDelLimite(peticion, deps.ahora())) return respuestaError('LIMITE_ALCANZADO');
    return respuesta(await confirmarAccion(carga, opcion, deps));
  });
}
