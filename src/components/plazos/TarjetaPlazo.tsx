import type { ReactNode } from 'react';
import { ExternalLink, ShieldCheck, Undo2 } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { ChipPlazo } from './ChipPlazo';
import { EXPLICACION_PLAZO, textoBase } from './textosPlazos';

type Props = {
  plazo: Plazo;
  /** Botón de la tarjeta («Arrepentirme», «Hacer el reclamo»). */
  accion?: ReactNode;
};

/**
 * Un plazo con su fecha, su certeza (R10), la base usada, el artículo con su fuente y los supuestos.
 * Una estimación nunca se presenta como cierta: el texto de la fecha y la etiqueta lo dicen.
 */
export function TarjetaPlazo({ plazo, accion }: Props) {
  const Icono = plazo.id === 'retracto' ? Undo2 : ShieldCheck;
  const pasado = plazo.estado === 'vencido' || plazo.estado === 'pudo_terminar';
  const base = textoBase(plazo);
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
        <span className={`grid size-11 flex-none place-items-center rounded-full ${pasado ? 'bg-surface-2 text-muted' : 'bg-primary-soft text-primary'}`}>
          <Icono aria-hidden className="size-[22px]" />
        </span>
        <h3 id={idTitulo} className="font-display text-[19px] font-bold leading-tight">{plazo.titulo}</h3>
      </div>

      {plazo.textoFecha && (
        <p className={`font-display font-bold leading-tight ${pasado ? 'text-lg text-muted' : 'text-[26px] tracking-tight'}`}>
          {plazo.textoFecha}
        </p>
      )}
      {plazo.estado === 'falta_dato' && plazo.pregunta && <p className="text-[15px]">{plazo.pregunta}</p>}
      {base && <p className="text-[15px] text-muted">{base}</p>}

      <div><ChipPlazo plazo={plazo} /></div>

      <p className="rl-help">
        {EXPLICACION_PLAZO[plazo.id]}{' '}
        {plazo.cita && <b className="text-text">Lo respalda el {plazo.cita}.</b>}{' '}
        {plazo.fuenteUrl && (
          <a
            href={plazo.fuenteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary underline underline-offset-2"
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

      {accion}
    </Tarjeta>
  );
}
