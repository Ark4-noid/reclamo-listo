import type { ReactNode, Ref } from 'react';
import type { AgenteId } from '@/contracts';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';

type Props = {
  /** Quién pregunta. */
  agente: AgenteId;
  /** La pregunta: es el título de la pantalla (H1). La palabra de E.7 va con `<em>`. */
  pregunta: ReactNode;
  /** Una línea de contexto bajo la pregunta. */
  bajada?: ReactNode;
  idTitulo?: string;
  /** Para llevar el foco a la pregunta al cambiar de paso. */
  refTitulo?: Ref<HTMLHeadingElement>;
};

/**
 * Burbuja de pregunta de los flujos fuera de maqueta (versión local de `BurbujaAgente`, que crea el bloque A en
 * paralelo): el personaje en un círculo con su tinte y la pregunta en una burbuja de papel.
 * En celular el personaje va arriba; desde 640 px, a la izquierda.
 */
export function BurbujaFlujo({ agente, pregunta, bajada, idTitulo, refTitulo }: Props) {
  return (
    <div data-burbuja-agente={agente} className="flex w-full flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-full"
        style={{ background: colorPersonaje(agente).tinte }}
      >
        <Personaje agente={agente} tam={42} />
      </span>
      <div className="rl-burbuja flex min-w-0 flex-1 flex-col gap-2 px-4 py-3.5 lg:px-5 lg:py-4">
        <p className="text-[14px] leading-tight font-extrabold text-text">{AGENTES[agente].nombre}</p>
        <h1 id={idTitulo} ref={refTitulo} tabIndex={refTitulo ? -1 : undefined} className="text-3xl text-balance outline-none sm:text-4xl">
          {pregunta}
        </h1>
        {bajada && <p className="text-lg text-pretty text-muted">{bajada}</p>}
      </div>
    </div>
  );
}
