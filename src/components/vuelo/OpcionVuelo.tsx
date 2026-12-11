import { ChevronRight, type LucideIcon } from 'lucide-react';

type Props = {
  titulo: string;
  detalle: string;
  Icono: LucideIcon;
  elegida?: boolean;
  onElegir: () => void;
  /** Identifica la opción en las pruebas y en el análisis de accesibilidad. */
  valor: string;
};

// Opción grande del boceto (.opt): 64 px de alto como mínimo, ícono, título y una línea de ayuda.
const OPCION =
  'grid min-h-16 w-full grid-cols-[44px_minmax(0,1fr)_20px] items-center gap-3 rounded-md border-[1.5px] bg-surface px-3.5 py-3 text-left hover:bg-surface-2';

export function OpcionVuelo({ titulo, detalle, Icono, elegida, onElegir, valor }: Props) {
  return (
    <button
      type="button"
      className={`${OPCION} ${elegida ? 'border-primary' : 'border-control'}`}
      aria-pressed={elegida ?? false}
      onClick={onElegir}
      data-opcion={valor}
    >
      <span aria-hidden className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
        <Icono className="size-[22px]" />
      </span>
      <span>
        <b className="block">{titulo}</b>
        <span className="text-sm text-muted">{detalle}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 text-muted" />
    </button>
  );
}
