import { after } from 'next/server';
import {
  ErrorReclamo, MAX_DIAS_COBRO, ProcesarSuscripcionPeticion, mensajeError,
  type ProcesarRespuesta,
} from '@/contracts';
import { obtenerEnv } from '@/lib/env';
import { diasEntre, hoyEn } from '@/lib/fechas';
import { ipDe, json } from '@/lib/http';
import { asegurarSinLanzar, conModulo, type Parametros } from '../../comun';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Cuerpo opcional: vacío, o JSON `{ fechaCobroManual?: Fecha }`. */
async function leerPeticion(peticion: Request): Promise<ProcesarSuscripcionPeticion> {
  const texto = (await peticion.text()).trim();
  return ProcesarSuscripcionPeticion.parse(texto === '' ? {} : JSON.parse(texto));
}

// POST /api/suscripciones/:id/procesar — inicia la corrida y responde de inmediato.
export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return conModulo({ escribe: true }, async (modulo) => {
    const { id } = await params;
    const { servicios, procesar } = modulo;
    if (!(await servicios.limites.permitir(ipDe(peticion), 'procesar'))) throw new ErrorReclamo('LIMITE_ALCANZADO');

    const { fechaCobroManual } = await leerPeticion(peticion);
    if (fechaCobroManual !== undefined) {
      // Misma regla de fechas que la corrida: el día es el de México, y el cobro va de hoy a hoy + 30.
      const dias = diasEntre(hoyEn('MX', servicios.ahora()), fechaCobroManual);
      if (!(dias >= 0 && dias <= MAX_DIAS_COBRO)) throw new ErrorReclamo('DATOS_INVALIDOS');
    }

    const suscripcion = await servicios.suscripciones.leer(id);
    if (!suscripcion) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');

    const corrida = await servicios.suscripciones.iniciarCorrida(id, fechaCobroManual ? { fechaCobroManual } : undefined);
    switch (corrida.resultado) {
      case 'sin_reintentos':
        throw new ErrorReclamo('SIN_REINTENTOS');
      case 'ya_lista':
        // Por si el aviso quedó sin programar: repetir «procesar» lo retoma.
        after(() => asegurarSinLanzar(modulo, id));
        return json({ runId: suscripcion.runId ?? '' } satisfies ProcesarRespuesta, 200);
      case 'en_curso':
        return json({ runId: corrida.runId } satisfies ProcesarRespuesta, 200);
      case 'iniciada': {
        const { runId } = corrida;
        const segundosAviso = obtenerEnv().FOLLOWUP_SECONDS;
        after(async () => {
          try {
            await procesar(id, runId, servicios, { segundosAviso });
          } catch (e) {
            // Red de seguridad: el orquestador no debería lanzar. Se deja el registro en error.
            console.error('[suscripciones] la corrida falló', e instanceof Error ? e.message : e);
            // Cierre atómico: si la corrida ya cerró (o es obsoleta) lanza y no se agrega nada.
            await servicios.suscripciones
              .cerrarCorrida(id, runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: mensajeError('ERROR_INTERNO'), agente: null } })
              .catch(() => undefined);
          }
          // Camino normal: el aviso se programa justo después del cierre.
          await asegurarSinLanzar(modulo, id);
        });
        return json({ runId } satisfies ProcesarRespuesta, 202);
      }
    }
  });
}
