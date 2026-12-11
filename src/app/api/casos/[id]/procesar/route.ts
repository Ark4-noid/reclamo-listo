import { after } from 'next/server';
import { ErrorReclamo, mensajeError, type ProcesarRespuesta } from '@/contracts';
import { obtenerContenedor } from '@/lib/container';
import { entradaUnicaActiva } from '@/lib/env';
import { ipDe, json, manejar } from '@/lib/http';
import { exigirDatosCompletos, obtenerModuloTipo } from '@/services/tipos';

export const runtime = 'nodejs';
export const maxDuration = 300;

type Parametros = { params: Promise<{ id: string }> };

// POST /api/casos/:id/procesar — inicia la corrida y responde de inmediato.
export function POST(peticion: Request, { params }: Parametros): Promise<Response> {
  return manejar({ escribe: true }, async () => {
    const { id } = await params;
    const { servicios, procesarCaso } = obtenerContenedor();
    if (!(await servicios.limites.permitir(ipDe(peticion), 'procesar'))) throw new ErrorReclamo('LIMITE_ALCANZADO');

    const caso = await servicios.casos.leer(id);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');

    if (entradaUnicaActiva() && (caso.estado === 'recibido' || caso.estado === 'error')) {
      exigirDatosCompletos(caso, obtenerModuloTipo(caso.tipo));
    }
    const corrida = await servicios.casos.iniciarCorrida(id);
    switch (corrida.resultado) {
      case 'sin_reintentos':
        throw new ErrorReclamo('SIN_REINTENTOS');
      case 'ya_lista':
        return json({ runId: caso.runId ?? '' } satisfies ProcesarRespuesta, 200);
      case 'en_curso':
        return json({ runId: corrida.runId } satisfies ProcesarRespuesta, 200);
      case 'iniciada': {
        const { runId } = corrida;
        after(async () => {
          try {
            await procesarCaso(id, runId, servicios);
          } catch (e) {
            // Red de seguridad: el orquestador no debería lanzar. Se deja el caso en error.
            console.error('[procesar] la corrida falló', e instanceof Error ? e.message : e);
            // Cierre atómico: si la corrida ya cerró (o es obsoleta) lanza y no se agrega nada.
            const mensaje = mensajeError('ERROR_INTERNO', caso.pais);
            await servicios.casos
              .cerrarCorrida(id, runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje, agente: null } })
              .catch(() => undefined);
          }
        });
        return json({ runId } satisfies ProcesarRespuesta, 202);
      }
    }
  });
}
