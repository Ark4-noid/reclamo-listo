'use client';

import { useState } from 'react';
import type { Traspaso } from './reductorEventos';
import { AGENTES } from './textos';

type Props = { traspasos: readonly Traspaso[] };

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
                <span className={completo ? 'block break-words' : 'block truncate'}>
                  <span className="font-semibold">{AGENTES[t.de].nombre} → {AGENTES[t.para].nombre}:</span> {t.texto}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
