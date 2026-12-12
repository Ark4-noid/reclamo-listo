'use client';

import { useMemo, type ReactNode } from 'react';
import type { EventoCaso, Pais } from '@/contracts';
import { HistorialTraspasos } from '../HistorialTraspasos';
import { TarjetaAgente } from '../TarjetaAgente';
import { ETAPAS, estadoEtapa, parejaALaVez, reducirEventos, type EtapaId, type Tablero } from '../reductorEventos';
import { ETAPA_NOMBRE } from '../textos';
import { ALaVez } from './ALaVez';
import { IndiceEtapas } from './IndiceEtapas';
import { Kicker } from './Kicker';
import mov from './movimiento.module.css';

type Props = {
  eventos: readonly EventoCaso[];
  runId: string | null;
  pais: Pais;
  /** «Lo que nos diste», arriba de la columna fija. */
  arriba: ReactNode;
};

/** La etapa cuyas tarjetas se ven a la derecha: la que está en curso; si no hay, la próxima; al final, la última. */
function etapaALaVista(t: Tablero): EtapaId {
  const activa = ETAPAS.find(e => estadoEtapa(t, e.id) === 'activa');
  const proxima = ETAPAS.find(e => estadoEtapa(t, e.id) === 'pendiente');
  return activa?.id ?? proxima?.id ?? 'escribir';
}

/**
 * El equipo en escritorio (docs/spec/v2/02-ui-responsiva.md §3, dos columnas 4/8). Izquierda, fija: lo que nos
 * diste y las tres etapas como línea vertical. Derecha: las tarjetas de la etapa a la vista y el historial.
 */
export function TableroEquipoAncho({ eventos, runId, pais, arriba }: Props) {
  const tablero = useMemo(() => reducirEventos(eventos, runId), [eventos, runId]);
  const id = etapaALaVista(tablero);
  const numero = ETAPAS.findIndex(e => e.id === id) + 1;
  const agentes = ETAPAS.find(e => e.id === id)?.agentes ?? [];

  return (
    <div className="grid grid-cols-[minmax(0,4fr)_minmax(0,8fr)] items-start gap-8">
      <div className="sticky top-6 flex flex-col gap-4 self-start">
        {arriba}
        <IndiceEtapas tablero={tablero} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <section aria-labelledby="titulo-etapa-vista" aria-live="polite" className="flex flex-col gap-3">
          <div className="flex min-h-8 flex-wrap items-center gap-3">
            <Kicker id="titulo-etapa-vista">Etapa {numero} · {ETAPA_NOMBRE[id]}</Kicker>
            {parejaALaVez(tablero, id) && <span className="ml-auto"><ALaVez /></span>}
          </div>
          <div key={id} className={`grid grid-cols-2 gap-3 ${mov.escalon}`}>
            {agentes.map(a => <TarjetaAgente key={a} tarjeta={tablero.tarjetas[a]} pais={pais} />)}
          </div>
        </section>
        <HistorialTraspasos traspasos={tablero.traspasos} />
      </div>
    </div>
  );
}
