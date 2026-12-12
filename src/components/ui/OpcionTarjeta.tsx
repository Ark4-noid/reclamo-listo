import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  titulo: string;
  /** Una línea con lo que pasa si la eliges. */
  detalle?: string;
  /** Ícono suelto, sin cuadro de fondo. */
  icono?: ReactNode;
  /**
   * Con valor, la opción se queda marcada (anillo de 2 px en tinta y punto de 20 px): no solo cambia el color.
   * Sin valor, la opción lleva a otra pantalla y muestra una flecha.
   */
  elegida?: boolean;
};

/**
 * Opción en tarjeta (libro de marca 2.0): toda la tarjeta se toca. Radio 20, borde de control de 2 px,
 * título en Figtree 700.
 */
export function OpcionTarjeta({ titulo, detalle, icono, elegida, className, type = 'button', ...resto }: Props) {
  return (
    <button
      type={type}
      aria-pressed={elegida}
      className={[
        'grid min-h-16 w-full items-center gap-3 rounded-lg border-2 bg-surface px-4 py-3 text-left hover:bg-surface-2',
        icono ? 'grid-cols-[28px_minmax(0,1fr)_20px]' : 'grid-cols-[minmax(0,1fr)_20px]',
        elegida ? 'border-primary' : 'border-control',
        className,
      ].filter(Boolean).join(' ')}
      {...resto}
    >
      {icono && <span aria-hidden className="grid place-items-center text-text">{icono}</span>}
      <span className="min-w-0">
        <b className="block font-bold break-words">{titulo}</b>
        {detalle && <span className="block text-[15px] text-muted">{detalle}</span>}
      </span>
      {elegida === undefined
        ? <ChevronRight aria-hidden className="size-5 text-muted" />
        : <span aria-hidden className={`size-5 rounded-full ${elegida ? 'border-[6px] border-primary' : 'border-2 border-control'}`} />}
    </button>
  );
}
