import { useId } from 'react';

type Paso = { titulo: string; detalle: string; tuyo: boolean };

const PASOS: readonly Paso[] = [
  { titulo: 'Foto', detalle: 'y tu relato', tuyo: true },
  { titulo: 'Equipo', detalle: 'siete agentes', tuyo: false },
  { titulo: 'Carta', detalle: 'con la ley', tuyo: false },
  { titulo: 'Aprobar', detalle: 'un botón', tuyo: true },
  { titulo: 'Enviar', detalle: 'correo y PDF', tuyo: false },
  { titulo: 'Seguimiento', detalle: 'recordatorio', tuyo: false },
];

const DESCRIPCION =
  'Seis pasos en orden: subes una foto y cuentas qué pasó; el equipo de siete agentes trabaja; queda la carta con la ley; tú la apruebas con un botón; se envía el correo con el PDF; y después viene el seguimiento con su recordatorio. Los pasos «Foto» y «Aprobar» los haces tú; el resto, el equipo.';

const CAJA = 'fill-surface stroke-line';
const CAJA_TUYA = 'fill-surface-2 stroke-text';
const quien = (p: Paso) => (p.tuyo ? 'Tú' : 'El equipo');

/**
 * Diagrama del flujo completo: foto → equipo → carta → aprobar → enviar → seguimiento.
 * Dos dibujos del mismo dato: en fila desde 640 px y en columna en celular, para que el texto no se achique.
 */
export function DiagramaFlujo() {
  const id = useId();
  const titulo = 'Cómo avanza un reclamo, de la foto al seguimiento';
  return (
    <figure className="grid gap-2">
      <svg
        role="img"
        aria-labelledby={`${id}-t ${id}-d`}
        viewBox="0 0 788 108"
        className="hidden h-auto w-full sm:block"
      >
        <title id={`${id}-t`}>{titulo}</title>
        <desc id={`${id}-d`}>{DESCRIPCION}</desc>
        {PASOS.map((p, i) => {
          const x = 1 + i * 134;
          return (
            <g key={p.titulo}>
              {i > 0 && <path d={`M${x - 20} 54h12m-5 -5l5 5l-5 5`} className="fill-none stroke-muted" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
              <rect x={x} y="1" width="116" height="106" rx="14" className={p.tuyo ? CAJA_TUYA : CAJA} strokeWidth={p.tuyo ? 2 : 1} />
              <text x={x + 58} y="28" textAnchor="middle" className="fill-muted font-sans text-[11px] font-bold tracking-[0.08em] uppercase">
                {quien(p)}
              </text>
              <text x={x + 58} y="62" textAnchor="middle" className="fill-text font-display text-[22px]">
                {p.titulo}
              </text>
              <text x={x + 58} y="86" textAnchor="middle" className="fill-muted font-sans text-[13px]">
                {p.detalle}
              </text>
            </g>
          );
        })}
      </svg>

      <svg role="img" aria-labelledby={`${id}-tv ${id}-dv`} viewBox="0 0 320 448" className="h-auto w-full sm:hidden">
        <title id={`${id}-tv`}>{titulo}</title>
        <desc id={`${id}-dv`}>{DESCRIPCION}</desc>
        {PASOS.map((p, i) => {
          const y = 1 + i * 78;
          return (
            <g key={p.titulo}>
              {i > 0 && <path d={`M160 ${y - 20}v12m-5 -5l5 5l5 -5`} className="fill-none stroke-muted" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
              <rect x="1" y={y} width="318" height="56" rx="14" className={p.tuyo ? CAJA_TUYA : CAJA} strokeWidth={p.tuyo ? 2 : 1} />
              <text x="18" y={y + 35} className="fill-text font-display text-[22px]">
                {p.titulo}
              </text>
              <text x="302" y={y + 25} textAnchor="end" className="fill-muted font-sans text-[11px] font-bold tracking-[0.08em] uppercase">
                {quien(p)}
              </text>
              <text x="302" y={y + 43} textAnchor="end" className="fill-muted font-sans text-[13px]">
                {p.detalle}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-sm text-muted">
        Con borde oscuro, lo que haces tú: subir la foto y aprobar. Lo demás lo hace el equipo.
      </figcaption>
    </figure>
  );
}
