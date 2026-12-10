// Presupuesto de tiempo de la corrida (docs/spec/03-agentes.md §5). Un solo reloj:
// objetivo 80 s, tope duro 100 s. Cada agente recibe una señal que vence en
// min(su tope, lo que queda − la reserva para lo que falta), encadenada a la señal global.
import { ErrorAgente } from '@/contracts';

export const TOTAL_MS = 100_000;

export type Presupuesto = {
  /** Milisegundos que quedan antes del tope duro. Nunca negativo. Tras `cerrar()` sigue contando. */
  restante(): number;
  transcurrido(): number;
  /** Se aborta al agotarse el presupuesto o al cerrar la corrida. */
  signal: AbortSignal;
  /** Señal para un agente: vence en min(topeMs, restante() − reservaMs). */
  paraAgente(topeMs: number, reservaMs: number): AbortSignal;
  /** Rechaza con TIEMPO_AGOTADO cuando el reloj llega al tope menos la reserva de cierre. No resuelve nunca. */
  agotado: Promise<never>;
  /** Fin de la corrida: detiene los relojes y aborta lo que siga en curso. */
  cerrar(): void;
};

/**
 * `reservaCierreMs` es el tiempo del tope duro que se guarda para la escritura final de la corrida:
 * el trabajo se aborta en `totalMs − reservaCierreMs`, de modo que el cierre también cabe en `totalMs`.
 */
export function crearPresupuesto(opciones: { totalMs?: number; reservaCierreMs?: number; ahoraMs?: () => number } = {}): Presupuesto {
  const totalMs = opciones.totalMs ?? TOTAL_MS;
  const limiteTrabajoMs = Math.max(0, totalMs - (opciones.reservaCierreMs ?? 0));
  const ahoraMs = opciones.ahoraMs ?? Date.now;
  const inicio = ahoraMs();
  const global = new AbortController();
  const relojes = new Set<ReturnType<typeof setTimeout>>();

  const programar = (ms: number, accion: () => void) => {
    const reloj = setTimeout(() => { relojes.delete(reloj); accion(); }, ms);
    relojes.add(reloj);
  };

  let rechazar: (motivo: unknown) => void = () => {};
  const agotado = new Promise<never>((_, reject) => { rechazar = reject; });
  agotado.catch(() => {}); // quien no lo espere no genera un rechazo sin manejar

  programar(limiteTrabajoMs, () => {
    const motivo = new ErrorAgente('TIEMPO_AGOTADO', { seRecupera: false });
    global.abort(motivo);
    rechazar(motivo);
  });

  const transcurrido = () => ahoraMs() - inicio;
  const restante = () => Math.max(0, totalMs - transcurrido());

  return {
    restante,
    transcurrido,
    signal: global.signal,
    agotado,
    paraAgente(topeMs, reservaMs) {
      const propio = new AbortController();
      const ms = Math.min(topeMs, restante() - reservaMs, limiteTrabajoMs - transcurrido());
      if (global.signal.aborted) propio.abort(global.signal.reason);
      else if (ms <= 0) propio.abort(new Error('Sin tiempo para este agente'));
      else {
        programar(ms, () => propio.abort(new Error(`El agente agotó su tope de ${Math.round(ms)} ms`)));
        global.signal.addEventListener('abort', () => propio.abort(global.signal.reason), { once: true });
      }
      return propio.signal;
    },
    cerrar() {
      for (const reloj of relojes) clearTimeout(reloj);
      relojes.clear();
      if (!global.signal.aborted) global.abort(new Error('La corrida terminó'));
    },
  };
}

/**
 * Espera una promesa, pero no más allá de la señal: si la señal se aborta, rechaza con su motivo
 * aunque la promesa siga viva. Así un agente que ignora su señal no retiene la corrida.
 */
export function conSenal<T>(promesa: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    promesa.catch(() => {});
    return Promise.reject(signal.reason);
  }
  return new Promise<T>((resolve, reject) => {
    const alAbortar = () => reject(signal.reason);
    signal.addEventListener('abort', alAbortar, { once: true });
    promesa.then(
      (valor) => { signal.removeEventListener('abort', alAbortar); resolve(valor); },
      (error) => { signal.removeEventListener('abort', alAbortar); reject(error); },
    );
  });
}
