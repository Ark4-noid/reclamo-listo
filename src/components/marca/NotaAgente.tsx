import type { ReactNode } from 'react';
import type { AgenteId } from '@/contracts';
import { AGENTES } from '../textos';
import { Personaje, colorPersonaje } from './Personaje';

type Props = {
  agente: AgenteId;
  /** Lo que dice el agente. Va después de su nombre: «Revisor. …». */
  children: ReactNode;
  /** Lado del personaje en píxeles. */
  tam?: number;
  className?: string;
};

/**
 * Nota de agente (libro de marca 2.0): franja con el tinte del agente, su personaje sin círculo y
 * «Nombre. Frase» en 16 px. Una por pantalla, y nunca como único lugar de algo que la persona debe hacer.
 * El nombre va en `--ui-text` 800; el color del agente solo está en el dibujo y en el tinte.
 */
export function NotaAgente({ agente, children, tam = 48, className }: Props) {
  return (
    <p
      data-nota-agente={agente}
      className={['grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg py-3 pr-4 pl-3 text-base text-text', className]
        .filter(Boolean)
        .join(' ')}
      style={{ background: colorPersonaje(agente).tinte }}
    >
      <Personaje agente={agente} tam={tam} />
      <span className="min-w-0 break-words">
        <b className="font-extrabold">{AGENTES[agente].nombre}.</b> {children}
      </span>
    </p>
  );
}
