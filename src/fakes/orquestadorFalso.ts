// Orquestador falso: reproduce la secuencia de ejemplo con pausas y deja el caso en listo_para_aprobar.
import { CorridaObsoleta, type ProcesarCaso } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { resultadoEjemplo } from './casoEjemplo';
import { eventosEjemplo } from './eventosEjemplo';

export type OpcionesOrquestadorFalso = {
  /** Pausa entre eventos, en ms. Por defecto, entre 400 y 900. */
  pausaMs?: () => number;
};

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function crearOrquestadorFalso(opciones: OpcionesOrquestadorFalso = {}): ProcesarCaso {
  const pausaMs = opciones.pausaMs ?? (() => 400 + Math.floor(Math.random() * 500));

  return async (casoId, runId, deps) => {
    try {
      const caso = await deps.casos.leer(casoId);
      if (!caso) return;
      const hoy = hoyEn(caso.pais, deps.ahora());

      // Todos los eventos salen ANTES de guardar el estado final: la página deja de sondear
      // cuando el estado sale de `procesando`, y tras ese cambio el repositorio rechaza escrituras.
      for (const evento of eventosEjemplo(hoy)) {
        await esperar(pausaMs());
        await deps.casos.agregarEvento(casoId, runId, evento);
      }
      await deps.casos.guardarEnCorrida(casoId, runId, {
        ...resultadoEjemplo(caso.persona.nombre, hoy),
        estado: 'listo_para_aprobar',
        error: null,
      });
      await deps.casos.borrarAudio(casoId);
    } catch (e) {
      if (!(e instanceof CorridaObsoleta)) throw e;
    } finally {
      await deps.casos.terminarCorrida(casoId, runId).catch(() => undefined);
    }
  };
}
