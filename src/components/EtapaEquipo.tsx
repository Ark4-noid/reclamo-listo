'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, TriangleAlert } from 'lucide-react';
import type { Pais } from '@/contracts';
import { TarjetaAgente } from './TarjetaAgente';
import { resumenTarjeta, type EstadoEtapa, type EtapaId, type Tarjeta } from './reductorEventos';
import { AGENTES, ETAPA_NOMBRE } from './textos';

type Props = {
  numero: number;
  id: EtapaId;
  estado: EstadoEtapa;
  tarjetas: readonly Tarjeta[];
  /** La pareja está trabajando al mismo tiempo. */
  aLaVez: boolean;
  pais: Pais;
};

function Numero({ numero, estado }: { numero: number; estado: EstadoEtapa }) {
  const color = estado === 'pendiente' ? 'bg-borde text-tinta-suave' : 'bg-acento text-on-primary';
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full text-base font-bold ${color}`}>
      {estado === 'cerrada' ? <Check className="size-4.5" strokeWidth={3} /> : numero}
    </span>
  );
}

export function EtapaEquipo({ numero, id, estado, tarjetas, aLaVez, pais }: Props) {
  const [abierta, setAbierta] = useState(false);
  const seccion = useRef<HTMLElement>(null);

  // Al empezar una etapa, la pantalla la sigue: así se ve a la pareja trabajando sin tener que bajar.
  useEffect(() => {
    if (estado !== 'activa' || numero === 1) return;
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    seccion.current?.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' });
  }, [estado, numero]);
  const nombre = ETAPA_NOMBRE[id];

  if (estado === 'pendiente') {
    return (
      <section aria-label={`Etapa ${numero}: ${nombre}, todavía no empieza`} className="flex items-center gap-3 px-1 py-1 text-tinta-suave">
        <Numero numero={numero} estado={estado} />
        <h3 className="font-semibold">{nombre}</h3>
        <p className="ml-auto text-right">{tarjetas.map(t => AGENTES[t.agente].nombre).join(' · ')}</p>
      </section>
    );
  }

  if (estado === 'activa') {
    return (
      <section ref={seccion} aria-label={`Etapa ${numero}: ${nombre}, en curso`} className="flex scroll-mt-32 animate-aparecer flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
          <Numero numero={numero} estado={estado} />
          <h3 className="text-lg font-semibold">{nombre}</h3>
          {aLaVez && (
            <p className="ml-auto inline-flex items-center gap-2 rounded-full bg-acento px-3 py-1 text-sm font-semibold text-on-primary">
              <span aria-hidden className="flex gap-0.5">
                <span className="size-1.5 animate-pulse rounded-full bg-on-primary" />
                <span className="size-1.5 animate-pulse rounded-full bg-on-primary [animation-delay:300ms]" />
              </span>
              Trabajan a la vez
            </p>
          )}
        </div>
        <div className="grid gap-3 min-[560px]:grid-cols-2">
          {tarjetas.map(t => <TarjetaAgente key={t.agente} tarjeta={t} pais={pais} />)}
        </div>
      </section>
    );
  }

  return (
    <section aria-label={`Etapa ${numero}: ${nombre}, terminada`} className="rounded-2xl border border-borde bg-papel">
      <button
        type="button"
        onClick={() => setAbierta(a => !a)}
        aria-expanded={abierta}
        className="flex min-h-13 w-full items-start gap-3 p-3 text-left"
      >
        <Numero numero={numero} estado={estado} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{nombre}</span>
          {!abierta && tarjetas.map(t => {
            const resumen = resumenTarjeta(t);
            const conProblema = t.estado === 'problema';
            const respaldo = t.aviso !== null && !conProblema;
            return (
              <span key={t.agente} className="mt-0.5 flex items-start gap-1.5">
                {conProblema || respaldo
                  ? <TriangleAlert aria-hidden className={`mt-1 size-4 shrink-0 ${conProblema ? 'text-rojo' : 'text-ambar'}`} />
                  : t.estado === 'listo' && <Check aria-hidden className="mt-1 size-4 shrink-0 text-acento" strokeWidth={3} />}
                <span className="min-w-0 break-words">
                  <span className="font-semibold">{AGENTES[t.agente].nombre}</span>
                  {resumen && <span className="text-tinta-suave"> {resumen}</span>}
                </span>
              </span>
            );
          })}
        </span>
        <ChevronDown aria-hidden className={`mt-1 size-5 shrink-0 text-tinta-suave transition-transform ${abierta ? 'rotate-180' : ''}`} />
        <span className="sr-only">{abierta ? 'Ocultar el detalle' : 'Ver el detalle'}</span>
      </button>
      {abierta && (
        <div className="grid gap-3 px-3 pb-3 min-[560px]:grid-cols-2">
          {tarjetas.map(t => <TarjetaAgente key={t.agente} tarjeta={t} pais={pais} />)}
        </div>
      )}
    </section>
  );
}
