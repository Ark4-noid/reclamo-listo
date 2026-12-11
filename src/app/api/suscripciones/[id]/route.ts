import { after } from 'next/server';
import { ErrorReclamo, type SuscripcionConEventos } from '@/contracts';
import { json } from '@/lib/http';
import { asegurarSinLanzar, conModulo, type Parametros } from '../comun';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// GET /api/suscripciones/:id?desde=<seq> — lectura para el sondeo y para el despertar de la página.
export function GET(peticion: Request, { params }: Parametros): Promise<Response> {
  return conModulo({}, async (modulo) => {
    const { id } = await params;
    const { servicios } = modulo;
    const desdeTexto = new URL(peticion.url).searchParams.get('desde');
    const desde = desdeTexto === null ? 0 : Number(desdeTexto);
    if (!Number.isInteger(desde) || desde < 0) throw new ErrorReclamo('DATOS_INVALIDOS');

    // `leer` aplica la transición perezosa a toca_decidir, gobernada por `aviso.instante`.
    const suscripcion = await servicios.suscripciones.leer(id);
    if (!suscripcion) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    const eventos = await servicios.suscripciones.leerEventos(id, desde);

    // Recuperación: si el aviso quedó sin programar (el servidor se cayó tras el cierre), esta lectura lo retoma.
    // No depende del estado: también vale si el registro ya está en toca_decidir.
    if (suscripcion.aviso?.correo?.estado === 'pendiente' && !suscripcion.decision) {
      after(() => asegurarSinLanzar(modulo, id));
    }
    return json({ suscripcion, eventos, ahora: servicios.ahora().toISOString() } satisfies SuscripcionConEventos);
  });
}
