import type { ReactNode } from 'react';
import { Accesos } from './Accesos';
import { BarraPestanas } from './BarraPestanas';
import { Encabezado } from './Encabezado';
import { Pie } from './Pie';

type Props = {
  children: ReactNode;
  /** «Envíame mis enlaces» está encendido (lo lee el layout). */
  recuperarPorCorreo?: boolean;
};

/**
 * Marco común de todas las páginas: «Saltar al contenido», navegación, contenido y pie.
 * Celular: fila de arriba y barra de pestañas fija abajo. Desde 1024 px, riel de 76 px a la izquierda;
 * desde 1280 px, barra lateral de 260 px. El contenido se corre ese mismo ancho.
 * Cada página pone su propio <main>; el marco solo le da el destino del salto.
 * En el DOM la barra de pestañas va al final: el foco pasa por el contenido antes de llegar a ella.
 */
export function MarcoSitio({ children, recuperarPorCorreo }: Props) {
  return (
    <div className="rl-marco flex min-h-dvh flex-col lg:pl-[76px] xl:pl-[260px]">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <Encabezado recuperarPorCorreo={recuperarPorCorreo} />
      {/* Desde 1024 px el encabezado es la barra lateral: los accesos van arriba a la derecha, sobre el contenido. */}
      <div className="mx-auto hidden w-full max-w-[1120px] justify-end px-8 pt-3 lg:flex">
        <Accesos />
      </div>
      <div id="contenido" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </div>
      <Pie />
      <BarraPestanas />
    </div>
  );
}
