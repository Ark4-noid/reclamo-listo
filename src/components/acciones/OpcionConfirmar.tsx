import { CircleCheck } from 'lucide-react';
import type { OpcionAccion } from '@/contracts';

type Props = {
  opcion: OpcionAccion;
  etiqueta: string;
  detalle: string;
  marcada: boolean;
  /** La decisión quedó a medias en el dominio: solo se puede terminar con esta misma opción. */
  deshabilitada?: boolean;
  onElegir?: (opcion: OpcionAccion) => void;
};

/**
 * Una opción de la confirmación: un botón de opción nativo dentro de su etiqueta (teclado, lector de pantalla y
 * formulario sin JavaScript funcionan solos). Las dos opciones usan exactamente el mismo estilo: la marcada se
 * distingue por el borde, el fondo y el visto, nunca por un color que empuje a elegirla.
 */
export function OpcionConfirmar({ opcion, etiqueta, detalle, marcada, deshabilitada, onElegir }: Props) {
  const idDetalle = `detalle-${opcion}`;
  return (
    <label
      className={[
        'group relative grid min-h-[72px] cursor-pointer grid-cols-[24px_minmax(0,1fr)_24px] items-start gap-3 rounded-[14px] border-2 p-4',
        'border-control bg-surface text-text transition-colors',
        'has-checked:border-primary has-checked:bg-primary-soft',
        'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
        'has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:text-muted',
      ].join(' ')}
    >
      <input
        type="radio"
        name="opcion"
        value={opcion}
        defaultChecked={marcada}
        disabled={deshabilitada}
        aria-describedby={idDetalle}
        onChange={() => onElegir?.(opcion)}
        className="mt-0.5 size-6 accent-[var(--ui-primary)]"
      />
      <span className="grid gap-1">
        <span className="font-display text-lg leading-6 font-bold">{etiqueta}</span>
        <span id={idDetalle} className="text-[15px] leading-[1.375rem] text-muted">{detalle}</span>
      </span>
      <CircleCheck aria-hidden className="mt-0.5 size-6 text-primary opacity-0 group-has-checked:opacity-100" />
    </label>
  );
}
