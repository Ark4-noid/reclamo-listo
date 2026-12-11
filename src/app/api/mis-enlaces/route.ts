import { after } from 'next/server';
import { MisEnlacesPeticion, type MisEnlacesRespuesta } from '@/contracts';
import { enMantenimiento } from '@/lib/env';
import { json } from '@/lib/http';
import { ipDePlataforma } from '@/services/misEnlaces/ip';
import { dependenciasMisEnlaces } from '@/services/misEnlaces/servicio';
import { procesarSolicitudEnlaces } from '@/services/misEnlaces/solicitar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cuerpo máximo (10 R3). Uno más grande recibe el mismo 202 y no se lee. */
const CUERPO_MAXIMO_BYTES = 512;

const RESPUESTA = { ok: true } as const satisfies MisEnlacesRespuesta;

/** El correo del cuerpo, o null si el cuerpo es grande, no es JSON o no tiene la forma. Nunca lanza. */
async function correoDelCuerpo(peticion: Request): Promise<string | null> {
  try {
    const declarado = Number(peticion.headers.get('content-length') ?? '0');
    if (declarado > CUERPO_MAXIMO_BYTES) return null;
    const texto = await peticion.text();
    if (new TextEncoder().encode(texto).byteLength > CUERPO_MAXIMO_BYTES) return null;
    const leido = MisEnlacesPeticion.safeParse(JSON.parse(texto));
    return leido.success ? leido.data.correo : null;
  } catch {
    return null;
  }
}

// POST /api/mis-enlaces { correo } — SIEMPRE 202 { ok: true }, haya o no casos, y antes de buscar:
// búsqueda, cuotas y envío van en `after()`, así el tiempo de respuesta no delata nada (04 §2, 10 R3).
// Sin CORREO_PEPPER la capacidad no existe: 404 (10 R9).
export async function POST(peticion: Request): Promise<Response> {
  const deps = dependenciasMisEnlaces();
  if (!deps) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });

  const correo = await correoDelCuerpo(peticion);
  const ip = ipDePlataforma(peticion);
  if (!enMantenimiento()) {
    after(async () => {
      try {
        await procesarSolicitudEnlaces(deps, { correo, ip });
      } catch (e) {
        console.error('[mis-enlaces] falló el proceso', e instanceof Error ? e.name : 'error');
      }
    });
  }
  return json(RESPUESTA, 202);
}
