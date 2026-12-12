'use client';

import type { ReactNode } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { useEsEscritorio } from '@/components/caso/useEsEscritorio';
import { Personaje, colorPersonaje } from '@/components/marca/Personaje';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { diasEntre, fechaCorta } from '@/lib/fechas';
import { ChipPlazo } from './ChipPlazo';
import { EXPLICACION_PLAZO, textoBase } from './textosPlazos';

type Props = {
  plazo: Plazo;
  /** Botón de la tarjeta («Arrepentirme», «Hacer el reclamo»). */
  accion?: ReactNode;
};

/**
 * Cuánto queda del plazo, de 0 a 1, o null si no hay con qué dibujar la barra. Un mínimo legal no vence
 * ese día y un plazo que ya pasó no tiene resto: ninguno lleva barra.
 */
function restoDelPlazo(p: Plazo): number | null {
  if (p.estado !== 'vigente' && p.estado !== 'por_vencer') return null;
  if (p.certeza === 'minimo_legal' || !p.desde || !p.vence || p.diasRestantes === null) return null;
  const total = diasEntre(p.desde, p.vence);
  if (total <= 0) return null;
  return Math.min(1, Math.max(0, p.diasRestantes / total));
}

/**
 * Un plazo: resumen antes del detalle (ficha 88 de la evaluación). Arriba, siempre a la vista: el título,
 * la fecha con su certeza (R10) en serif, el chip y el botón. Bajo «Cómo lo calculamos» (cerrado en celular,
 * abierto desde 1024 px): la base usada, la explicación, el artículo con su fuente y los supuestos.
 * Ningún texto cambia: solo baja un nivel. Una estimación nunca se presenta como cierta.
 * Los plazos son de Derechos: su personaje va en lugar del ícono.
 */
export function TarjetaPlazo({ plazo, accion }: Props) {
  const escritorio = useEsEscritorio();
  const pasado = plazo.estado === 'vencido' || plazo.estado === 'pudo_terminar';
  const base = textoBase(plazo);
  const resto = restoDelPlazo(plazo);
  const idTitulo = `plazo-${plazo.id}`;
  return (
    <Tarjeta
      como="article"
      turno={plazo.estado === 'por_vencer'}
      aria-labelledby={idTitulo}
      data-plazo={plazo.id}
      data-estado={plazo.estado}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={`grid size-11 flex-none place-items-center rounded-full ${pasado ? 'bg-surface-2' : ''}`}
          style={pasado ? undefined : { background: colorPersonaje('derechos').tinte }}
        >
          <Personaje agente="derechos" tam={40} />
        </span>
        <h3 id={idTitulo} className="text-[21px] leading-tight">{plazo.titulo}</h3>
      </div>

      {plazo.textoFecha && (
        <p className={`rl-cifra leading-tight ${pasado ? 'text-xl text-muted' : 'text-[26px]'}`}>
          {plazo.textoFecha}
        </p>
      )}
      {plazo.estado === 'falta_dato' && plazo.pregunta && <p className="text-[15px]">{plazo.pregunta}</p>}

      <div><ChipPlazo plazo={plazo} /></div>

      {resto !== null && plazo.desde && plazo.vence && (
        // Decorativa: lo que dice ya está en la fecha y en el chip. El relleno es lo que queda del plazo.
        <div aria-hidden className="flex flex-col gap-1.5" data-barra-plazo>
          <div className="flex h-2 justify-end overflow-hidden rounded-full bg-surface-2">
            <span
              className={`h-full rounded-full ${plazo.estado === 'por_vencer' ? 'bg-turn-fg' : ''}`}
              style={{ width: `${Math.round(resto * 100)}%`, ...(plazo.estado === 'por_vencer' ? {} : { background: colorPersonaje('derechos').color }) }}
            />
          </div>
          <div className="flex justify-between gap-3 text-[14px] text-muted">
            <span>{fechaCorta(plazo.desde)}</span>
            <span>{fechaCorta(plazo.vence)}</span>
          </div>
        </div>
      )}

      {accion}

      <details className="group border-t border-line" open={escritorio || undefined} data-calculo-plazo>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
          Cómo lo calculamos
          <ChevronDown aria-hidden className="ml-auto size-[18px] flex-none text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-2 pb-1">
          {base && <p className="text-[15px] text-muted">{base}</p>}
          <p className="rl-help">
            {EXPLICACION_PLAZO[plazo.id]}{' '}
            {plazo.cita && <b className="text-text">Lo respalda el {plazo.cita}.</b>}{' '}
            {plazo.fuenteUrl && (
              <a
                href={plazo.fuenteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rl-enlace gap-1"
                aria-label={`Ver la ley: ${plazo.cita} (se abre en otra pestaña)`}
              >
                Ver la ley<ExternalLink aria-hidden className="size-4" />
              </a>
            )}
          </p>
          {plazo.supuestos.length > 0 && (
            <ul className="flex flex-col gap-1 text-[15px] text-muted" aria-label="Supuestos del cálculo">
              {plazo.supuestos.map(s => <li key={s}>{s}</li>)}
            </ul>
          )}
        </div>
      </details>
    </Tarjeta>
  );
}
