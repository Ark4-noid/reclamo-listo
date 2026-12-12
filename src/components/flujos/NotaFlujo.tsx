import type { ReactNode } from 'react';
import type { AgenteId } from '@/contracts';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';

type Props = {
  agente: AgenteId;
  children: ReactNode;
  /** Lado del personaje en píxeles. */
  tam?: number;
  className?: string;
};

/**
 * Nota de agente de los flujos fuera de maqueta (versión local de `NotaAgente`, que crea el bloque A en paralelo):
 * franja con el tinte del agente, su personaje sin círculo y «Nombre: frase» en 16 px.
 * El nombre va en `--ui-text` 800; el color del agente nunca es texto.
 */
export function NotaFlujo({ agente, children, tam = 44, className }: Props) {
  return (
    <p
      data-nota-agente={agente}
      className={['flex items-center gap-3 rounded-lg px-4 py-3 text-text', className].filter(Boolean).join(' ')}
      style={{ background: colorPersonaje(agente).tinte }}
    >
      <Personaje agente={agente} tam={tam} />
      <span className="min-w-0 break-words">
        <b className="font-extrabold">{AGENTES[agente].nombre}:</b> {children}
      </span>
    </p>
  );
}
