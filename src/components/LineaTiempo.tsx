import { Check } from 'lucide-react';

export type HitoLinea = {
  /** `eventual`: un paso que solo ocurre si se cumple una condición («Si no responden»). */
  estado: 'hecho' | 'pendiente' | 'eventual';
  cuando: string;
  texto: string;
  /** El paso pendiente le toca a la persona: solo entonces su punto va en coral. */
  tuTurno?: boolean;
};

type Props = { hitos: readonly HitoLinea[]; etiqueta?: string };

function Punto({ hito }: { hito: HitoLinea }) {
  if (hito.estado === 'hecho') {
    return (
      <span aria-hidden className="grid size-[22px] place-items-center rounded-full bg-done-fg text-surface lg:size-[26px]">
        <Check className="size-3.5" strokeWidth={3.5} />
      </span>
    );
  }
  if (hito.estado === 'eventual') {
    return <span aria-hidden className="size-[22px] rounded-full border-2 border-dashed border-control bg-surface lg:size-[26px]" />;
  }
  // Pendiente: lo que sigue. En tinta; en coral solo si le toca a la persona (nunca como texto).
  return (
    <span aria-hidden className={`grid size-[22px] place-items-center rounded-full border-2 bg-surface lg:size-[26px] ${hito.tuTurno ? 'border-accent' : 'border-primary'}`}>
      <span className={`size-2.5 rounded-full ${hito.tuTurno ? 'bg-accent' : 'bg-primary'}`} />
    </span>
  );
}

/**
 * Línea de tiempo (libro de marca 2.0). Vertical en celular y horizontal desde 1024 px.
 * Lo hecho: punto verde sólido con visto y tramo verde. Lo que sigue: punto con borde de 2 px.
 * Lo condicional: borde punteado, para que no se confunda con un paso seguro. El estado también va en texto
 * para el lector de pantalla.
 */
export function LineaTiempo({ hitos, etiqueta = 'Qué pasa ahora' }: Props) {
  return (
    <ol aria-label={etiqueta} className="rl-card flex flex-col p-4 lg:flex-row lg:gap-4 lg:p-5">
      {hitos.map((hito, i) => {
        const ultimo = i === hitos.length - 1;
        const tramo = hito.estado === 'hecho' ? 'bg-done-fg' : 'bg-line';
        return (
          <li
            key={hito.cuando}
            data-hito={hito.estado}
            className={`relative grid grid-cols-[22px_minmax(0,1fr)] gap-3 lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-2.5 ${ultimo ? '' : 'pb-5 lg:pb-0'}`}
          >
            {!ultimo && (
              <span
                aria-hidden
                className={`absolute top-[26px] bottom-1 left-2.5 w-0.5 rounded-full lg:top-3 lg:right-[-12px] lg:bottom-auto lg:left-[34px] lg:h-0.5 lg:w-auto ${tramo}`}
              />
            )}
            <Punto hito={hito} />
            <p className="min-w-0 break-words">
              <b className="block text-[15px] leading-snug">
                {hito.cuando}
                {hito.estado === 'hecho' && <span className="sr-only"> (hecho)</span>}
              </b>
              <span className="text-[14px] leading-snug text-muted">{hito.texto}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
