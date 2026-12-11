import { AccionPeticion, ErrorReclamo, httpDeError, mensajeError, type CargaAccion } from '@/contracts';
import { verificarAccion } from '@/lib/accion';
import { ipDe, json, manejar, respuestaError } from '@/lib/http';
import { confirmarAccion, type ResultadoConfirmar } from '@/services/acciones/confirmar';
import { almacenAcciones, depsAcciones, secretoAcciones } from '@/services/acciones/entorno';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** 05 §5: 30 POST por IP por hora. */
const LIMITE_POR_HORA = 30;
const MAX_CUERPO = 2048;

const noEncontrado = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });

/** Destino de vuelta a la página de confirmación del mismo token (formulario sin JavaScript). */
const pagina = (token: string, error = false) => `/a/${encodeURIComponent(token)}${error ? '?r=error' : ''}`;

function irA(peticion: Request, ruta: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: new URL(ruta, peticion.url).toString(), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

async function leerCuerpo(peticion: Request): Promise<{ datos: unknown; formulario: boolean }> {
  const tipo = peticion.headers.get('content-type') ?? '';
  const crudo = await peticion.text();
  if (crudo.length > MAX_CUERPO) throw new ErrorReclamo('DATOS_INVALIDOS');
  if (tipo.includes('application/json')) return { datos: JSON.parse(crudo) as unknown, formulario: false };
  // Formulario HTML (funciona sin JavaScript): application/x-www-form-urlencoded.
  const campos = new URLSearchParams(crudo);
  const datos: Record<string, string> = {};
  for (const campo of ['token', 'opcion']) {
    const valor = campos.get(campo);
    if (valor) datos[campo] = valor;
  }
  return { datos, formulario: true };
}

async function dentroDelLimite(peticion: Request, ahora: Date): Promise<boolean> {
  const ip = ipDe(peticion).replace(/[^0-9a-zA-Z.:_-]/g, '').slice(0, 64) || 'desconocida';
  const hora = ahora.toISOString().slice(0, 13);
  const n = Number(await almacenAcciones().ejecutar('contar', [`limite:accion:ip:${ip}:${hora}`], ['3600']));
  return n <= LIMITE_POR_HORA;
}

function respuestaJson(r: ResultadoConfirmar): Response {
  if (r.resultado === 'hecho') return json({ destino: r.destino });
  if (r.resultado === 'en_curso') return respuestaError('EN_CURSO');
  return Response.json(
    { error: { codigo: 'YA_DECIDIDO', mensaje: mensajeError('YA_DECIDIDO') }, decision: r.decision, destino: r.destino },
    { status: httpDeError('YA_DECIDIDO'), headers: { 'Cache-Control': 'no-store' } },
  );
}

// POST /api/acciones { token, opcion? } — la ÚNICA vía por la que un botón de correo cambia algo.
// La página /a/[token] (GET) solo muestra; esto ocurre cuando la persona toca «Confirmar».
export function POST(peticion: Request): Promise<Response> {
  const secreto = secretoAcciones();
  if (!secreto) return Promise.resolve(noEncontrado()); // R9: sin secreto, la capacidad no existe.

  return manejar({ escribe: true }, async () => {
    const deps = depsAcciones();
    const { datos, formulario } = await leerCuerpo(peticion);
    const pedido = AccionPeticion.safeParse(datos);
    if (!pedido.success) {
      if (formulario && typeof (datos as { token?: unknown }).token === 'string') {
        return irA(peticion, pagina((datos as { token: string }).token));
      }
      return respuestaError('DATOS_INVALIDOS');
    }
    const { token, opcion } = pedido.data;

    if (!await dentroDelLimite(peticion, deps.ahora())) {
      return formulario ? irA(peticion, pagina(token, true)) : respuestaError('LIMITE_ALCANZADO');
    }

    let carga: CargaAccion;
    try {
      carga = verificarAccion(token, secreto, deps.ahora());
    } catch (e) {
      // 400 TOKEN_INVALIDO o 410 TOKEN_VENCIDO. Con formulario, la página explica el motivo sin detalles.
      if (formulario && e instanceof ErrorReclamo) return irA(peticion, pagina(token));
      throw e;
    }

    try {
      const resultado = await confirmarAccion(carga, opcion, deps);
      if (!formulario) return respuestaJson(resultado);
      return irA(peticion, resultado.resultado === 'hecho' ? resultado.destino : pagina(token));
    } catch (e) {
      // El dominio falló: el registro queda `pendiente` y caduca solo. La página ofrece reintentar.
      if (formulario && e instanceof ErrorReclamo) return irA(peticion, pagina(token, true));
      throw e;
    }
  });
}
