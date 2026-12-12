import type { ReactNode } from 'react';
import type { AgenteId } from '@/contracts';
import { AGENTES } from '../textos';
import { Personaje, colorPersonaje } from './Personaje';

/** Los siete, en el orden en que trabajan. El Mensajero no lleva personaje. */
export const EQUIPO = Object.keys(AGENTES) as AgenteId[];

type Props = {
  /** La frase que acompaña a las caras. Por defecto, «Tu equipo de 7 agentes está listo para tu caso.». */
  children?: ReactNode;
  className?: string;
};

/**
 * Fila de caras del equipo: las siete, sin encimar, cada una sobre su tinte. Las caras son decorativas;
 * lo que dicen va en el texto de al lado.
 */
export function FilaEquipo({ children, className }: Props) {
  return (
    <div className={['flex flex-wrap items-center gap-x-3 gap-y-1', className].filter(Boolean).join(' ')}>
      <span aria-hidden className="flex gap-1.5">
        {EQUIPO.map(agente => (
          <span key={agente} className="grid size-[34px] place-items-center rounded-full" style={{ background: colorPersonaje(agente).tinte }}>
            <Personaje agente={agente} tam={28} />
          </span>
        ))}
      </span>
      <p className="min-w-0 text-[15px] text-text">{children ?? `Tu equipo de ${EQUIPO.length} agentes está listo para tu caso.`}</p>
    </div>
  );
}
