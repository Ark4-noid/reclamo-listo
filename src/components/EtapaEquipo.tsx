'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Pais } from '@/contracts';
import { ALaVez } from './caso/ALaVez';
import { LineaResumen } from './caso/LineaResumen';
import { NumeroEtapa } from './caso/NumeroEtapa';
import mov from './caso/movimiento.module.css';
import { TarjetaAgente } from './TarjetaAgente';
import type { EstadoEtapa, EtapaId, Tarjeta } from './reductorEventos';
import { AGENTES, ETAPA_NOMBRE } from './textos';

type Props = {
  numero: number;
  id: EtapaId;
  estado: EstadoEtapa;
  tarjetas: readonly Tarjeta[];
  /** La pareja está trabajando al mismo tiempo. */
  aLaVez: boolean;
  pais: Pais;
  /** Nivel del título de la etapa: 2 en la pantalla del equipo, 3 dentro de «Lo que alcanzamos a hacer». */
  nivel?: 2 | 3;
};

/** Una etapa del equipo en la columna de celular: pendiente en una línea, activa con sus tarjetas, terminada plegada. */
export function EtapaEquipo({ numero, id, estado, tarjetas, aLaVez, pais, nivel = 2 }: Props) {
  const Titulo = nivel === 2 ? 'h2' : 'h3';
  const tituloTarjeta = nivel === 2 ? 'h3' : 'h4';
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
      <section aria-label={`Etapa ${numero}: ${nombre}, todavía no empieza`} data-etapa={estado} className="rl-rail-i flex items-center gap-2.5 px-1 py-1 text-muted">
        <NumeroEtapa numero={numero} estado={estado} />
        <Titulo className="font-sans text-[15px] font-bold tracking-normal">{nombre}</Titulo>
        <p className="ml-auto text-right text-[15px]">{tarjetas.map(t => AGENTES[t.agente].nombre).join(' · ')}</p>
      </section>
    );
  }

  if (estado === 'activa') {
    return (
      <section ref={seccion} aria-label={`Etapa ${numero}: ${nombre}, en curso`} data-etapa={estado} className="rl-rail-i flex scroll-mt-32 animate-aparecer flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-1">
          <NumeroEtapa numero={numero} estado={estado} />
          <Titulo className="font-sans text-[15px] font-bold tracking-normal text-text">{nombre}</Titulo>
          {aLaVez && <span className="ml-auto"><ALaVez /></span>}
        </div>
        <div className={`grid gap-3 @[560px]:grid-cols-2 ${mov.escalon}`}>
          {tarjetas.map(t => <TarjetaAgente key={t.agente} tarjeta={t} pais={pais} titulo={tituloTarjeta} />)}
        </div>
      </section>
    );
  }

  return (
    <section aria-label={`Etapa ${numero}: ${nombre}, terminada`} data-etapa={estado} className="rl-rail-i rl-card">
      <button
        type="button"
        onClick={() => setAbierta(a => !a)}
        aria-expanded={abierta}
        className="flex min-h-13 w-full items-start gap-2.5 rounded-lg p-3.5 text-left"
      >
        <NumeroEtapa numero={numero} estado={estado} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 text-[15px]">
          <span className="font-bold text-text">{nombre}</span>
          {!abierta && tarjetas.map(t => <LineaResumen key={t.agente} tarjeta={t} />)}
        </span>
        <ChevronDown aria-hidden className={`mt-0.5 size-5 shrink-0 text-muted transition-transform ${abierta ? 'rotate-180' : ''}`} />
        <span className="sr-only">{abierta ? 'Ocultar el detalle' : 'Ver el detalle'}</span>
      </button>
      {abierta && (
        <div className="grid gap-3 px-3.5 pb-3.5 @[560px]:grid-cols-2">
          {tarjetas.map(t => <TarjetaAgente key={t.agente} tarjeta={t} pais={pais} titulo={tituloTarjeta} />)}
        </div>
      )}
    </section>
  );
}
