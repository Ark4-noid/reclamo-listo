import { z } from 'zod';
import { ErrorReclamo } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { avisosPlazosActivos, plazosActivos } from '@/lib/env';
import { json, manejar } from '@/lib/http';
import { ipDePlataforma } from '@/services/misEnlaces/ip';
import { registrarCorreoAvisos } from '@/services/plazos/correoAvisos';
import { conCabecerasPrivadas } from '@/services/plazos/lectura';
import { presupuestoRutaCompartido } from '@/services/plazos/presupuesto';
import { vistaDeAgregado } from '@/services/plazos/vista';
import { segundosDemoDesdeEntorno } from '@/services/tipos/plazos';

export const runtime = 'nodejs';

type Parametros = { params: Promise<{ id: string }> };

const MAX_CUERPO = 512;
const Cuerpo = z.object({ correo: z.email().max(254) });
const ID = /^[A-Za-z0-9_-]{21,128}$/;

// POST /api/casos/:id/avisos { correo } — guarda a dónde avisar y programa los avisos de plazo.
export async function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return conCabecerasPrivadas(await manejar({ escribe: true }, async () => {
    if (!plazosActivos()) throw new ErrorReclamo('CASO_NO_EXISTE');
    const { id } = await params;
    if (!ID.test(id)) throw new ErrorReclamo('CASO_NO_EXISTE');
    const { servicios } = obtenerContenedor();
    // R3: 5 por IP por hora con la IP que pone la plataforma; los 3 cambios de destinatario los aplica el repositorio.
    if (!(await servicios.limites.permitir(ipDePlataforma(peticion), 'avisos'))) throw new ErrorReclamo('LIMITE_ALCANZADO');
    // Tope global propio de la ruta (50 por hora): no comparte cupo con la tarea diaria ni con «mis enlaces».
    if (!(await presupuestoRutaCompartido()(servicios.ahora()))) throw new ErrorReclamo('LIMITE_ALCANZADO');

    const texto = await peticion.text();
    if (new TextEncoder().encode(texto).length > MAX_CUERPO) throw new ErrorReclamo('DATOS_INVALIDOS');
    const { correo } = Cuerpo.parse(JSON.parse(texto));

    const ahora = servicios.ahora();
    const segundosDemo = segundosDemoDesdeEntorno();
    const agregado = await registrarCorreoAvisos(id, correo, { casos: servicios.casos, ahora, segundosDemo });
    const caso = await servicios.casos.leerSinEfectos(id);
    return json(vistaDeAgregado(agregado, { ahora, casoVigente: caso !== null, avisosActivos: avisosPlazosActivos(), segundosDemo }));
  }));
}
