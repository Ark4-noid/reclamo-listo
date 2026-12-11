'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AgenteId } from '@/contracts';
import { IconoAgente } from './caso/IconoAgente';
import { Kicker } from './caso/Kicker';
import type { Traspaso } from './reductorEventos';
import { AGENTES } from './textos';

type Props = {
  traspasos: readonly Traspaso[];
  /** Nivel del título: hermano de las etapas (h2), o dentro de «Lo que alcanzamos a hacer» (h3). */
  titulo?: 'h2' | 'h3';
};

function Quien({ agente }: { agente: AgenteId }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold text-text">
      <IconoAgente agente={agente} className="size-4 text-primary" />
      {AGENTES[agente].nombre}
    </span>
  );
}

/** Lo que se pasan entre ellos (.hist del boceto). Cada mensaje se abre entero con un toque. */
export function HistorialTraspasos({ traspasos, titulo = 'h2' }: Props) {
  const [abierto, setAbierto] = useState<number | null>(null);
  if (traspasos.length === 0) return null;

  return (
    <section aria-labelledby="titulo-traspasos" className="rl-card flex flex-col gap-2.5 p-4 lg:p-5">
      <Kicker como={titulo} id="titulo-traspasos">Lo que se pasan entre ellos</Kicker>
      <ol className="flex flex-col gap-1.5 text-[15px]">
        {traspasos.map(t => {
          const completo = abierto === t.seq;
          return (
            <li key={t.seq} className="animate-aparecer">
              <button
                type="button"
                onClick={() => setAbierto(completo ? null : t.seq)}
                aria-expanded={completo}
                className={`min-h-11 w-full rounded-md px-3 py-2 text-left ${t.devuelta ? 'bg-turn-bg text-turn-fg' : 'hover:bg-surface-2'}`}
              >
                {t.devuelta && <span className="block text-[14px] font-bold tracking-wide uppercase">Devuelta para corregir</span>}
                <span className="flex flex-wrap items-center gap-x-1.5">
                  <Quien agente={t.de} />
                  <ArrowRight aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />
                  <span className="sr-only">→</span>
                  <Quien agente={t.para} />
                </span>
                <span className={`block break-words ${t.devuelta ? '' : 'text-muted'} ${completo ? '' : 'line-clamp-1'}`}>{t.texto}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
