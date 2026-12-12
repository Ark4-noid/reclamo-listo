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

// Opción en tarjeta (fila 23 del mapeo): 64 px de alto como mínimo, radio 20, borde de control de 2 px,
// ícono, título en Figtree 700 y una línea de ayuda. La elegida se marca con el borde en tinta.
const OPCION =
  'grid min-h-16 w-full grid-cols-[44px_minmax(0,1fr)_20px] items-center gap-3 rounded-lg border-2 bg-surface px-3.5 py-3 text-left hover:bg-surface-2';

export function OpcionVuelo({ titulo, detalle, Icono, elegida, onElegir, valor }: Props) {
  return (
    <button
      type="button"
      className={`${OPCION} ${elegida ? 'border-primary' : 'border-control'}`}
      aria-pressed={elegida ?? false}
      onClick={onElegir}
      data-opcion={valor}
    >
      <span aria-hidden className="grid size-11 place-items-center rounded-full bg-surface-2 text-text">
        <Icono className="size-[22px]" />
      </span>
      <span>
        <b className="block">{titulo}</b>
        <span className="text-[15px] text-muted">{detalle}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 text-muted" />
    </button>
  );
}
