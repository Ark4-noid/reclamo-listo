'use client';

import { useMemo } from 'react';
import type { EventoCaso, Pais } from '@/contracts';
import { EtapaEquipo } from './EtapaEquipo';
import { HistorialTraspasos } from './HistorialTraspasos';
import { ETAPAS, estadoEtapa, parejaALaVez, reducirEventos } from './reductorEventos';

type Props = {
  eventos: readonly EventoCaso[];
  /** Corrida vigente: los eventos de otra no se cuentan. */
  runId: string | null;
  pais: Pais;
};

/** El equipo en una columna: etapas apiladas y el historial. Celular, y lo alcanzado en la pantalla de error. */
export function TableroEquipo({ eventos, runId, pais }: Props) {
  const tablero = useMemo(() => reducirEventos(eventos, runId), [eventos, runId]);

  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-col gap-3" aria-live="polite">
        {ETAPAS.map((etapa, i) => (
          <EtapaEquipo
            key={etapa.id}
            numero={i + 1}
            id={etapa.id}
            estado={estadoEtapa(tablero, etapa.id)}
            tarjetas={etapa.agentes.map(a => tablero.tarjetas[a])}
            aLaVez={parejaALaVez(tablero, etapa.id)}
            pais={pais}
          />
        ))}
      </div>
      <HistorialTraspasos traspasos={tablero.traspasos} />
    </div>
  );
}
