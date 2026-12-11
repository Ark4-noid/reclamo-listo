import { registrarCorreoSuscripcion } from '@/services/registrarCorreo';
// Orquestador falso de suscripciones: reproduce la secuencia de ejemplo con pausas y deja el registro
// en `vigilando`, con el aviso ya `pendiente` en el mismo cierre. No lee la captura: siempre «ve» Cine Demo,
// con la prueba empezando hoy (fecha de México) y el cobro en 7 días, salvo que la persona haya escrito la fecha.
import { CorridaObsoleta, ERRORES, MAX_DIAS_COBRO, type CodigoError, type ProcesarSuscripcion } from '@/contracts';
import { diasEntre, hoyEn } from '@/lib/fechas';
import { eventosSuscripcionEjemplo } from './eventosSuscripcion';
import { lecturaEjemplo, resultadoSuscripcionEjemplo } from './suscripcionEjemplo';

export type OpcionesOrquestadorSuscripcionFalso = {
  /** Pausa entre eventos, en ms. Por defecto, entre 400 y 900. */
  pausaMs?: () => number;
  /** ¿El correo de la persona puede recibir el aviso (DEMO_INBOX ∪ ALLOWED_RECIPIENTS)? Por defecto, sí. */
  puedeRecibirAviso?: (correo: string) => boolean;
};

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export function crearOrquestadorSuscripcionFalso(opciones: OpcionesOrquestadorSuscripcionFalso = {}): ProcesarSuscripcion {
  const pausaMs = opciones.pausaMs ?? (() => 400 + Math.floor(Math.random() * 500));
  const puedeRecibirAviso = opciones.puedeRecibirAviso ?? (() => true);

  return async (id, runId, deps, { segundosAviso }) => {
    try {
      const registro = await deps.suscripciones.leer(id);
      if (!registro) return;
      const hoy = hoyEn('MX', deps.ahora());

      // Misma regla de fechas que el cruce real, solo para la fecha escrita por la persona.
      if (registro.fechaCobroManual) {
        const dias = diasEntre(hoy, registro.fechaCobroManual);
        const codigo: CodigoError | null = dias < 0 ? 'COBRO_YA_PASO' : dias > MAX_DIAS_COBRO ? 'COBRO_MUY_LEJOS' : null;
        if (codigo) {
          await deps.suscripciones.agregarEvento(id, runId, { tipo: 'caso.estado', estado: 'procesando' });
          await deps.suscripciones.cerrarCorrida(id, runId, {
            estado: 'error',
            error: { codigo, mensaje: ERRORES[codigo].texto, agente: 'coordinador' },
            cambios: { lectura: lecturaEjemplo(hoy) },
          });
          return;
        }
      }

      const persona = registro.persona;
      if (!persona) {
        await deps.suscripciones.cerrarCorrida(id, runId, { estado: 'preparada',
          cambios: resultadoSuscripcionEjemplo({ id, hoy, persona: null, cierre: deps.ahora(), fechaCobroManual: registro.fechaCobroManual }),
        });
        return;
      }
      const resultado = (cierre: Date) => resultadoSuscripcionEjemplo({
        id,
        hoy,
        persona,
        cierre,
        segundosAviso,
        fechaCobroManual: registro.fechaCobroManual,
        correoPermitido: puedeRecibirAviso(persona.correo),
      });

      // `caso.listo` no se emite aquí: lo agrega `cerrarCorrida`, en el mismo paso en que guarda
      // el resultado, el estado y el aviso.
      const previsto = resultado(deps.ahora());
      const eventos = eventosSuscripcionEjemplo({ hoy, datos: previsto.datos, aviso: previsto.aviso! })
        .filter(e => e.tipo !== 'caso.listo');
      for (const evento of eventos) {
        await esperar(pausaMs());
        await deps.suscripciones.agregarEvento(id, runId, evento);
      }
      await esperar(pausaMs());
      const guardada = await deps.suscripciones.cerrarCorrida(id, runId, { estado: 'vigilando', cambios: resultado(deps.ahora()) });
      await registrarCorreoSuscripcion(guardada, deps);
    } catch (e) {
      // Corrida obsoleta: otra tomó el registro. Cualquier otro error sube a la ruta, que cierra en error.
      if (!(e instanceof CorridaObsoleta)) throw e;
    }
  };
}
