import { ChipEstado, type EstadoChip } from '@/components/ui/ChipEstado';
import { BarraPasos } from './BarraPasos';
import { BotonSonido } from './sonido/BotonSonido';

type Props = {
  tienda: string | null;
  /** Sin dato (todavía no se lee el caso), sin chip. */
  chip: EstadoChip | null;
  paso: number;
  completo?: boolean;
};

/**
 * Subencabezado de una página de caso, bajo el encabezado común (MarcoSitio): título del caso en Instrument Serif 400, chip de estado
 * con el botón para silenciar los sonidos y barra de cuatro pasos. En escritorio, título y chip a la izquierda y la barra a la derecha, en una línea.
 * No es un segundo <header>: el banner de la página es el del marco.
 */
export function EncabezadoCaso({ tienda, chip, paso, completo }: Props) {
  return (
    <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center lg:gap-6">
      {/* El botón de sonido va fuera del grupo que se parte en líneas y siempre arriba a la derecha: con un comercio
          de nombre largo, el nombre pasa a dos líneas (y se corta con puntos suspensivos) o el chip baja, pero el
          ícono no se mueve. El grupo mide al menos lo que el botón (44 px) para que, en una línea, queden centrados. */}
      <div className="flex min-w-0 items-start gap-2.5">
        <div className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <p
            className="mr-auto line-clamp-2 min-w-0 font-display text-[22px] leading-tight font-normal tracking-[-0.01em] break-words lg:text-2xl"
            title={tienda ?? undefined}
          >
            {tienda ? `Reclamo a ${tienda}` : 'Tu reclamo'}
          </p>
          {chip && <ChipEstado estado={chip} />}
        </div>
        <BotonSonido />
      </div>
      <BarraPasos actual={paso} completo={completo} />
    </div>
  );
}
