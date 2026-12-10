'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AgenteId } from '@/contracts';
import type { Traspaso } from './reductorEventos';
import { AGENTES } from './textos';

type Props = { traspasos: readonly Traspaso[] };

function Quien({ agente }: { agente: AgenteId }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold">
      <span aria-hidden>{AGENTES[agente].icono}</span>
      {AGENTES[agente].nombre}
    </span>
  );
}

export function HistorialTraspasos({ traspasos }: Props) {
  const [abierto, setAbierto] = useState<number | null>(null);
  if (traspasos.length === 0) return null;

  return (
    <section aria-label="Lo que se pasan entre ellos" className="flex flex-col gap-2">
      <h3 className="bloque-titulo px-1">Lo que se pasan entre ellos</h3>
      <ol className="flex flex-col gap-1.5">
        {traspasos.map(t => {
          const completo = abierto === t.seq;
          return (
            <li key={t.seq} className="animate-aparecer">
              <button
                type="button"
                onClick={() => setAbierto(completo ? null : t.seq)}
                aria-expanded={completo}
                className={`min-h-11 w-full rounded-xl border px-3 py-2 text-left ${t.devuelta ? 'border-ambar-borde bg-ambar-suave text-ambar' : 'border-borde bg-papel'}`}
              >
                {t.devuelta && <span className="block text-sm font-bold uppercase tracking-wide">Devuelta para corregir</span>}
                <span className="flex flex-wrap items-center gap-x-1.5">
                  <Quien agente={t.de} />
                  <ArrowRight aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />
                  <span className="sr-only">→</span>
                  <Quien agente={t.para} />
                </span>
                <span className={`block break-words ${t.devuelta ? '' : 'text-tinta-suave'} ${completo ? '' : 'line-clamp-1'}`}>{t.texto}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
