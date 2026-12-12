import { useId } from 'react';
import type { AgenteId } from '@/contracts';
import { Personaje } from '../marca/Personaje';
import { AGENTES } from '../textos';

type Nodo = { agente: AgenteId; hace: string; x: number; y: number };

const IZQ = 10;
const CENTRO = 110;
const DER = 210;

// Columna izquierda, centro o derecha; cada fila baja 94.
const NODOS: readonly Nodo[] = [
  { agente: 'lector', hace: 'Lee tu foto', x: IZQ, y: 70 },
  { agente: 'escucha', hace: 'Entiende tu relato', x: DER, y: 70 },
  { agente: 'coordinador', hace: 'Cruza foto y relato', x: CENTRO, y: 164 },
  { agente: 'derechos', hace: 'Ley y plazos', x: IZQ, y: 258 },
  { agente: 'detective', hace: 'Canal oficial', x: DER, y: 258 },
  { agente: 'redactor', hace: 'Escribe la carta', x: CENTRO, y: 352 },
  { agente: 'revisor', hace: 'Coteja datos y tono', x: CENTRO, y: 446 },
];

// Flechas rectas: de dónde a dónde (la punta la pone el marcador).
const FLECHAS: readonly string[] = [
  'M100 40V64', 'M300 40V64',
  'M100 134L160 160', 'M300 134L240 160',
  'M160 228L100 254', 'M240 228L300 254',
  'M100 322L160 348', 'M300 322L240 348',
  'M200 416V440', 'M200 510V534', 'M200 590V614',
];

const DESCRIPCION =
  'Tu foto va al Lector y tu relato o nota de voz a Escucha. El Coordinador cruza lo que encontraron y reparte el trabajo a Derechos, que busca la ley y calcula los plazos, y al Detective, que busca el canal oficial de la empresa. Con eso el Redactor escribe la carta y el Revisor la coteja; puede devolverla una sola vez. La carta queda lista para que tú la apruebes. Solo entonces el Mensajero prepara el PDF, envía el correo y programa el recordatorio.';

const ROTULO = 'fill-muted font-sans text-[11px] font-bold tracking-[0.08em] uppercase';

/** Quién hace qué en el equipo: de tu foto y tu relato a la carta, tu aprobación y el envío. */
export function DiagramaEquipo() {
  const id = useId();
  return (
    <svg role="img" aria-labelledby={`${id}-t ${id}-d`} viewBox="0 0 400 672" className="h-auto w-full max-w-[400px]">
      <title id={`${id}-t`}>Quién hace qué en el equipo de agentes</title>
      <desc id={`${id}-d`}>{DESCRIPCION}</desc>
      <defs>
        <marker id={`${id}-punta`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" className="fill-none stroke-muted" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {FLECHAS.map(d => (
        <path key={d} d={d} className="fill-none stroke-muted" strokeWidth="1.5" markerEnd={`url(#${id}-punta)`} />
      ))}
      {/* El Revisor puede devolverle la carta al Redactor, una sola vez. */}
      <path d="M290 478C338 478 338 384 296 384" className="fill-none stroke-muted" strokeWidth="1.5" strokeDasharray="4 4" markerEnd={`url(#${id}-punta)`} />
      <text x="334" y="424" className="fill-muted font-sans text-[11px]">
        <tspan x="334" dy="0">devuelve,</tspan>
        <tspan x="334" dy="14">una vez</tspan>
      </text>

      {[{ x: IZQ, texto: 'Tu foto' }, { x: DER, texto: 'Tu relato o tu voz' }].map(({ x, texto }) => (
        <g key={texto}>
          <rect x={x} y="1" width="180" height="39" rx="12" className="fill-surface-2 stroke-text" strokeWidth="2" />
          <text x={x + 90} y="26" textAnchor="middle" className="fill-text font-sans text-[14px] font-bold">
            {texto}
          </text>
        </g>
      ))}

      {NODOS.map(({ agente, hace, x, y }) => (
        <g key={agente}>
          <rect x={x} y={y} width="180" height="64" rx="14" className="fill-surface stroke-line" />
          <circle cx={x + 32} cy={y + 32} r="23" style={{ fill: `var(--ui-ag-${agente}-bg)` }} />
          <g transform={`translate(${x + 12} ${y + 12})`}>
            <Personaje agente={agente} tam={40} />
          </g>
          <text x={x + 62} y={y + 29} className="fill-text font-sans text-[15px] font-extrabold">
            {AGENTES[agente].nombre}
          </text>
          <text x={x + 62} y={y + 47} className="fill-muted font-sans text-[12px]">
            {hace}
          </text>
        </g>
      ))}

      <rect x="80" y="541" width="240" height="49" rx="14" className="fill-surface-2 stroke-text" strokeWidth="2" />
      <text x="200" y="561" textAnchor="middle" className={ROTULO}>
        Tú
      </text>
      <text x="200" y="580" textAnchor="middle" className="fill-text font-sans text-[15px] font-extrabold">
        Revisas y apruebas la carta
      </text>

      <rect x="60" y="621" width="280" height="50" rx="14" className="fill-surface stroke-line" strokeDasharray="5 4" />
      <text x="200" y="642" textAnchor="middle" className="fill-text font-sans text-[15px] font-extrabold">
        Mensajero
      </text>
      <text x="200" y="660" textAnchor="middle" className="fill-muted font-sans text-[12px]">
        PDF, correo y recordatorio
      </text>
    </svg>
  );
}
