import type { ReactNode } from 'react';
import type { AgenteId } from '@/contracts';
import { AGENTES } from '../textos';
import { Personaje, colorPersonaje } from './Personaje';

type Props = {
  agente: AgenteId;
  children: ReactNode;
  /**
   * `pregunta`: avatar de 48 px y burbuja de papel (20/20/20/6), para lo que el agente le pregunta a la persona.
   * `hilo`: avatar de 40 px y burbuja crema (4/18/18/18), para «Lo que hizo tu equipo».
   */
  variante?: 'pregunta' | 'hilo';
  /** Va junto al nombre, en gris: «para Derechos». */
  detalle?: ReactNode;
  /** Id del texto de la burbuja, para ligarlo a un campo con `aria-labelledby`. */
  idTexto?: string;
  className?: string;
};

const FORMA = {
  pregunta: { avatar: 'size-12', dibujo: 40, burbuja: 'rounded-[20px_20px_20px_6px] border border-line bg-surface px-4 py-3' },
  hilo: { avatar: 'size-10', dibujo: 34, burbuja: 'rounded-[4px_18px_18px_18px] bg-surface-2 px-3.5 py-2.5' },
} as const;

/**
 * Burbuja de un agente (libro de marca 2.0): su personaje en un círculo con su tinte y lo que dice al lado.
 * El nombre va en `--ui-text` 800. No lleva nada que parezca una caja para responder.
 */
export function BurbujaAgente({ agente, children, variante = 'pregunta', detalle, idTexto, className }: Props) {
  const forma = FORMA[variante];
  return (
    <div data-burbuja-agente={agente} className={['grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3', className].filter(Boolean).join(' ')}>
      <span aria-hidden className={`grid ${forma.avatar} place-items-center rounded-full`} style={{ background: colorPersonaje(agente).tinte }}>
        <Personaje agente={agente} tam={forma.dibujo} />
      </span>
      <div className={`min-w-0 text-text ${forma.burbuja}`}>
        <p className="text-[14px] leading-snug font-extrabold">
          {AGENTES[agente].nombre}
          {detalle && <span className="font-normal text-muted"> {detalle}</span>}
        </p>
        <div id={idTexto} className="text-base break-words">{children}</div>
      </div>
    </div>
  );
}
