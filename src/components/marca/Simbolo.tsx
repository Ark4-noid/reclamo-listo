// El símbolo de la marca: un ticket de cuatro dientes en una retícula de 48 unidades.
// En «Cancela a tiempo» el visto se cambia por una campana. Marca 2.0: ticket en tinta y visto coral.
// Los colores salen de los tokens
// --ui-logo-ticket y --ui-logo-glyph, así el símbolo sigue al modo oscuro sin variantes.

export type GlifoSimbolo = 'visto' | 'campana';

const TICKET = 'M8 12a7 7 0 0 1 7-7h18a7 7 0 0 1 7 7V41l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3Z';

const GLIFOS: Record<GlifoSimbolo, { d: string; trazo: number }> = {
  visto: { d: 'M16 24.5l5.5 5.5L32 18.5', trazo: 4.5 },
  campana: {
    d: 'M24 14.6c-3.9 0-6.5 2.9-6.5 6.6v4.1l-2.2 2.8h17.4l-2.2-2.8v-4.1c0-3.7-2.6-6.6-6.5-6.6ZM21.6 31.6a2.6 2.6 0 0 0 4.8 0',
    trazo: 3.2,
  },
};

/** Alto mínimo del símbolo según el libro de marca. */
export const ALTO_MINIMO_SIMBOLO = 20;

type Props = {
  glifo?: GlifoSimbolo;
  /** Alto en píxeles. Nunca menos de 20. */
  alto?: number;
  /** Con título, el símbolo se anuncia como imagen; sin él, es decorativo. */
  titulo?: string;
  className?: string;
};

export function Simbolo({ glifo = 'visto', alto = 32, titulo, className }: Props) {
  const h = Math.max(ALTO_MINIMO_SIMBOLO, alto);
  const w = Math.round((h * 40) / 45);
  const g = GLIFOS[glifo];
  const accesible = titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true };
  return (
    <svg
      viewBox="4 2 40 45"
      width={w}
      height={h}
      focusable="false"
      data-glifo={glifo}
      className={['shrink-0', className].filter(Boolean).join(' ')}
      {...accesible}
    >
      <path d={TICKET} className="fill-logo-ticket" />
      <path
        d={g.d}
        fill="none"
        className="stroke-logo-glyph"
        strokeWidth={g.trazo}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
