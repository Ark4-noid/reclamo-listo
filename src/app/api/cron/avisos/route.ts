import { timingSafeEqual } from 'node:crypto';
import { obtenerContenedor } from '@/lib/container';
import { avisosPlazosActivos, obtenerEnv, plazosActivos } from '@/lib/env';
import { json, manejar, respuestaError } from '@/lib/http';
import { despacharAvisos } from '@/services/plazos/despacho';
import { presupuestoEnviosCompartido } from '@/services/plazos/presupuesto';
import { segundosDemoDesdeEntorno } from '@/services/tipos/plazos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function autorizado(cabecera: string | null, secreto: string): boolean {
  const esperado = Buffer.from(`Bearer ${secreto}`);
  const recibido = Buffer.from(cabecera ?? '');
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

// GET /api/cron/avisos — excepción documentada de R2: la invoca el programador del despliegue, que
// solo emite GET, con `Authorization: Bearer {CRON_SECRET}`. Con PLAZOS apagada: 404. Sin el secreto: 503 (R9).
// Con una cabecera incorrecta: 401 sin hacer nada. Repetirla no reenvía (claves de deduplicación).
export function GET(peticion: Request): Promise<Response> {
  return manejar({}, async () => {
    // Con PLAZOS apagada la ruta no existe (mismo 404 que las demás capacidades apagadas).
    if (!plazosActivos()) return respuestaError('CASO_NO_EXISTE');
    if (!avisosPlazosActivos()) return json({ error: { codigo: 'AVISOS_APAGADOS' } }, 503);
    const secreto = (process.env.CRON_SECRET ?? '').trim();
    if (!autorizado(peticion.headers.get('authorization'), secreto)) return json({ error: { codigo: 'NO_AUTORIZADO' } }, 401);

    const { servicios } = obtenerContenedor();
    const env = obtenerEnv();
    const resultado = await despacharAvisos({
      casos: servicios.casos,
      correo: servicios.correo,
      ahora: servicios.ahora(),
      urlBase: env.NEXT_PUBLIC_BASE_URL,
      buzonDemo: env.DEMO_INBOX,
      permitidos: env.ALLOWED_RECIPIENTS,
      segundosDemo: segundosDemoDesdeEntorno(),
      presupuesto: presupuestoEnviosCompartido(),
    });
    return json(resultado);
  });
}
