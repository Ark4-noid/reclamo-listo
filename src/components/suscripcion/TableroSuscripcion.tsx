'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, TriangleAlert } from 'lucide-react';
import type { EventoCaso } from '@/contracts';
import { HistorialTraspasos } from '../HistorialTraspasos';
import { Personaje } from '../marca/Personaje';
import type { EstadoEtapa, Tarjeta } from '../reductorEventos';
import { TarjetaAgente } from '../TarjetaAgente';
import { AGENTES } from '../textos';
import { OFICIO_SUSCRIPCION, datosDe, resumenDe, rotuloDe, tableroSuscripcion, type AgenteSuscripcion, type EtapaSuscripcion } from './etapasSuscripcion';

type Props = {
  eventos: readonly EventoCaso[];
  /** Corrida vigente: los eventos de otra no se cuentan. */
  runId: string | null;
};

/**
 * La tarjeta de agente de la app, con el oficio propio de este trámite. El rótulo del resultado
 * («Servicio de demostración», «Por reglas»…) se pinta aparte de sus datos.
 */
function TarjetaDelTramite({ tarjeta }: { tarjeta: Tarjeta }) {
  const sinRotulo = tarjeta.resultado ? { ...tarjeta, resultado: { ...tarjeta.resultado, datos: datosDe(tarjeta) } } : tarjeta;
  return (
    <TarjetaAgente
      tarjeta={sinRotulo}
      pais="MX"
      titulo="h4"
      oficio={OFICIO_SUSCRIPCION[tarjeta.agente as AgenteSuscripcion]}
      rotulo={rotuloDe(tarjeta)}
    />
  );
}

function Numero({ numero, estado }: { numero: number; estado: EstadoEtapa }) {
  const color = estado === 'pendiente' ? 'bg-surface-2 text-muted' : 'bg-primary text-on-primary';
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full text-base font-bold ${color}`}>
      {estado === 'cerrada' ? <Check className="size-4.5" strokeWidth={3} /> : numero}
    </span>
  );
}

function Etapa({ numero, etapa }: { numero: number; etapa: EtapaSuscripcion }) {
  const [abierta, setAbierta] = useState(false);
  const seccion = useRef<HTMLElement>(null);
  const { estado, nombre, tarjetas } = etapa;

  // Al empezar una etapa, la pantalla la sigue.
  useEffect(() => {
    if (estado !== 'activa' || numero === 1) return;
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    seccion.current?.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' });
  }, [estado, numero]);

  if (estado === 'pendiente') {
    return (
      <section aria-label={`Etapa ${numero}: ${nombre}, todavía no empieza`} className="flex items-center gap-3 px-1 py-1 text-muted">
        <Numero numero={numero} estado={estado} />
        <h3 className="text-xl">{nombre}</h3>
        <p className="ml-auto text-right">{tarjetas.map(t => AGENTES[t.agente].nombre).join(' · ')}</p>
      </section>
    );
  }

  if (estado === 'activa') {
    return (
      <section ref={seccion} aria-label={`Etapa ${numero}: ${nombre}, en curso`} className="flex scroll-mt-32 animate-aparecer flex-col gap-3">
        <div className="flex items-center gap-3 px-1">
          <Numero numero={numero} estado={estado} />
          <h3 className="text-2xl">{nombre}</h3>
        </div>
        <div className="grid gap-3 min-[560px]:grid-cols-2">
          {tarjetas.map(t => <TarjetaDelTramite key={t.agente} tarjeta={t} />)}
        </div>
      </section>
    );
  }

  return (
    <section aria-label={`Etapa ${numero}: ${nombre}, terminada`} className="rl-card shadow-none">
      <button type="button" onClick={() => setAbierta(a => !a)} aria-expanded={abierta} className="flex min-h-13 w-full items-start gap-3 rounded-lg p-3 text-left">
        <Numero numero={numero} estado={estado} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl leading-8">{nombre}</span>
          {!abierta && tarjetas.map(t => {
            const conProblema = t.estado === 'problema';
            const respaldo = t.aviso !== null && !conProblema;
            const rotulo = rotuloDe(t);
            return (
              <span key={t.agente} className="mt-1.5 flex items-start gap-2">
                <Personaje agente={t.agente} tam={24} />
                <span className="min-w-0 break-words text-muted">
                  <span className="font-extrabold text-text">{AGENTES[t.agente].nombre}:</span> {resumenDe(t)}
                  {rotulo && <span className="font-bold text-turn-fg"> · {rotulo}</span>}
                  {(conProblema || respaldo) && (
                    <TriangleAlert aria-hidden className={`ml-1.5 inline size-4 align-[-2px] ${conProblema ? 'text-error-fg' : 'text-turn-fg'}`} />
                  )}
                </span>
              </span>
            );
          })}
        </span>
        <span className="sr-only">{abierta ? 'Ocultar el detalle' : 'Ver el detalle'}</span>
        <ChevronDown aria-hidden className={`mt-1 size-5 shrink-0 text-muted transition-transform ${abierta ? 'rotate-180' : ''}`} />
      </button>
      {abierta && (
        <div className="grid gap-3 px-3 pb-3 min-[560px]:grid-cols-2">
          {tarjetas.map(t => <TarjetaDelTramite key={t.agente} tarjeta={t} />)}
        </div>
      )}
    </section>
  );
}

/** El equipo de este trámite: Leer, Buscar y Escribir, y debajo lo que se pasan entre ellos. */
export function TableroSuscripcion({ eventos, runId }: Props) {
  const { etapas, tablero } = useMemo(() => tableroSuscripcion(eventos, runId), [eventos, runId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3" aria-live="polite">
        {etapas.map((etapa, i) => <Etapa key={etapa.id} numero={i + 1} etapa={etapa} />)}
      </div>
      <HistorialTraspasos traspasos={tablero.traspasos} />
    </div>
  );
}
