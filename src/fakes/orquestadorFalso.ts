// Orquestador falso: reproduce la secuencia de ejemplo con pausas y deja el caso en listo_para_aprobar.
import { CorridaObsoleta, type ProcesarCaso } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { resultadoEjemplo } from './casoEjemplo';
import { eventosEjemplo } from './eventosEjemplo';
import { casoV2Ejemplo } from './casosV2Ejemplo';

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
      const hoy = hoyEn(caso.pais ?? 'MX', deps.ahora());

      if (caso.tipo !== 'defecto') {
        const ejemplo = casoV2Ejemplo(caso.tipo);
        await deps.casos.borrarAudio(casoId);
        const cambios = {
          relato: ejemplo.relato, boleta: ejemplo.boleta, hechos: ejemplo.hechos,
          derecho: ejemplo.derecho, normas: ejemplo.normas, canal: ejemplo.canal,
          carta: ejemplo.carta, revision: ejemplo.revision, escalamiento: ejemplo.escalamiento,
          plazos: ejemplo.plazos, vuelo: ejemplo.vuelo, cobro: ejemplo.cobro,
        };
        await deps.casos.cerrarCorrida(casoId, runId, { estado: caso.tipo === 'plazos' ? 'plazos_guardados' : 'listo_para_aprobar', cambios });
        return;
      }

      // Los eventos terminales (`caso.estado` final y `caso.listo`) no se emiten aquí:
      // los agrega `cerrarCorrida`, en el mismo paso en que guarda el resultado y el estado.
      const eventos = eventosEjemplo(hoy).filter(e => e.tipo !== 'caso.listo' && !(e.tipo === 'caso.estado' && e.estado !== 'procesando'));
      for (const evento of eventos) {
        await esperar(pausaMs());
        await deps.casos.agregarEvento(casoId, runId, evento);
      }
      await esperar(pausaMs());
      await deps.casos.borrarAudio(casoId);
      await deps.casos.cerrarCorrida(casoId, runId, {
        estado: 'listo_para_aprobar',
        cambios: resultadoEjemplo(caso.persona?.nombre ?? '[Tu nombre]', hoy),
      });
    } catch (e) {
      // Corrida obsoleta: otra tomó el caso. Cualquier otro error sube a la ruta, que cierra en error.
      if (!(e instanceof CorridaObsoleta)) throw e;
    }
  };
}
