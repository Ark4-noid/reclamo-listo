// Banco de pruebas de suscripciones: repositorio de Redis sobre el almacén simulado, con reloj propio.
import type { EventoNuevo, RepositorioSuscripciones, Suscripcion } from '@/contracts';
import { PERSONA_EJEMPLO, resultadoSuscripcionEjemplo } from '@/fakes';
import { hoyEn } from '@/lib/fechas';
import { crearAlmacenMemoria, type AlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioSuscripciones } from '@/services/suscripciones';

export const T0 = Date.parse('2026-12-12T15:00:00.000Z'); // sábado, 09:00 en México
export const CAPTURA = { mime: 'image/png' as const, bytes: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) };
export const PASO: EventoNuevo = { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu correo de bienvenida' };

export type BancoSuscripciones = {
  almacen: AlmacenMemoria;
  repo: RepositorioSuscripciones;
  ahora: () => Date;
  avanzar: (segundos: number) => void;
  /** Crea un registro en `recibido`. */
  crear: () => Promise<Suscripcion>;
  /** Crea, inicia una corrida y la cierra en `vigilando` con el resultado de ejemplo. */
  vigilando: (o?: { segundosAviso?: number; correoPermitido?: boolean; fechaCobroManual?: string }) => Promise<Suscripcion>;
};

export function crearBancoSuscripciones(): BancoSuscripciones {
  let ms = T0;
  const ahora = () => new Date(ms);
  const almacen = crearAlmacenMemoria(ahora);
  let n = 0;
  const repo = crearRepositorioSuscripciones(almacen, {
    ahora, nuevoId: () => `sus_prueba_${String(n += 1).padStart(3, '0')}`, nuevoRunId: () => `run_${String(n += 1).padStart(3, '0')}`,
  });
  const crear = () => repo.crear({ persona: PERSONA_EJEMPLO, captura: CAPTURA });
  return {
    almacen, repo, ahora, crear,
    avanzar(segundos) { ms += segundos * 1000; },
    async vigilando(o = {}) {
      const { id, persona } = await crear();
      const corrida = await repo.iniciarCorrida(id);
      if (corrida.resultado !== 'iniciada') throw new Error('no se pudo iniciar la corrida');
      return repo.cerrarCorrida(id, corrida.runId, {
        estado: 'vigilando',
        cambios: resultadoSuscripcionEjemplo({ id, persona, hoy: hoyEn('MX', ahora()), cierre: ahora(), ...o }),
      });
    },
  };
}
