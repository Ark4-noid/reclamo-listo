'use client';

import { useMemo } from 'react';
import type { EventoCaso, Pais } from '@/contracts';
import { LoQueNosDiste } from './caso/LoQueNosDiste';
import { MarcadorEquipo } from './caso/MarcadorEquipo';
import { TableroEquipoAncho } from './caso/TableroEquipoAncho';
import { TituloPantalla } from './caso/TituloPantalla';
import { useEsEscritorio } from './caso/useEsEscritorio';
import { TableroEquipo } from './TableroEquipo';
import { reducirEventos } from './reductorEventos';
import { comprobante } from './textos';

type Props = {
  eventos: readonly EventoCaso[];
  runId: string | null;
  pais: Pais;
  reconectando: boolean;
  /** Lo que la persona contó, para «Lo que nos diste» en escritorio. */
  relato: string | null;
};

export function PantallaEquipo({ eventos, runId, pais, reconectando, relato }: Props) {
  const escritorio = useEsEscritorio();
  const tablero = useMemo(() => reducirEventos(eventos, runId), [eventos, runId]);
  return (
    <div className="flex flex-col gap-5 lg:gap-7">
      <TituloPantalla destacada="en tu caso" bajada="Toma cerca de un minuto. Puedes cerrar la página y volver: seguimos trabajando.">
        Tu equipo está en tu caso.
      </TituloPantalla>
      {reconectando && <p role="status" className="rl-chip rl-chip--turn self-start">Reconectando…</p>}
      <MarcadorEquipo tablero={tablero} />
      {escritorio
        ? (
          <TableroEquipoAncho
            eventos={eventos}
            runId={runId}
            pais={pais}
            arriba={<LoQueNosDiste relato={relato} comprobante={comprobante(pais)} />}
          />
        )
        : <TableroEquipo eventos={eventos} runId={runId} pais={pais} />}
    </div>
  );
}
