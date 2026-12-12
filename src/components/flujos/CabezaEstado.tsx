import type { ReactNode } from 'react';
import type { AgenteId } from '@/contracts';
import { Personaje, colorPersonaje } from '../marca/Personaje';

type Props = {
  /** El personaje que da la cara en este estado (Revisor al cerrar, Coordinador en un error…). */
  agente: AgenteId;
  /** El chip del estado: siempre ícono y palabra. */
  children?: ReactNode;
};

/** Cabeza de una pantalla de estado: el personaje en su círculo con tinte y, al lado, el chip del estado. */
export function CabezaEstado({ agente, children }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        aria-hidden
        className="grid size-14 shrink-0 place-items-center rounded-full"
        style={{ background: colorPersonaje(agente).tinte }}
      >
        <Personaje agente={agente} tam={50} />
      </span>
      {children}
    </div>
  );
}
