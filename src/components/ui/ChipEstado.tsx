import { Circle, CircleAlert, CircleCheck, Hand, LoaderCircle, Send, type LucideIcon } from 'lucide-react';

// Chip del estado de un trámite. Siempre ícono y palabra: el color nunca va solo.

export type EstadoChip = 'preparacion' | 'te-toca' | 'enviado' | 'resuelto' | 'problema' | 'inactivo';

const ESTADOS: Record<EstadoChip, { clase: string; Icono: LucideIcon; texto: string }> = {
  preparacion: { clase: 'rl-chip--prep', Icono: LoaderCircle, texto: 'En preparación' },
  'te-toca': { clase: 'rl-chip--turn', Icono: Hand, texto: 'Te toca a ti' },
  enviado: { clase: 'rl-chip--sent', Icono: Send, texto: 'Enviado' },
  resuelto: { clase: 'rl-chip--done', Icono: CircleCheck, texto: 'Resuelto' },
  problema: { clase: 'rl-chip--error', Icono: CircleAlert, texto: 'Con un problema' },
  inactivo: { clase: 'rl-chip--idle', Icono: Circle, texto: 'Sin novedades' },
};

type Props = {
  estado: EstadoChip;
  /** Cambia la palabra (por ejemplo «Vigilando»); el ícono y el color siguen al estado. */
  texto?: string;
  icono?: LucideIcon;
  className?: string;
};

export function ChipEstado({ estado, texto, icono, className }: Props) {
  const e = ESTADOS[estado];
  const Icono = icono ?? e.Icono;
  return (
    <span className={['rl-chip', e.clase, className].filter(Boolean).join(' ')} data-estado={estado}>
      <Icono aria-hidden strokeWidth={2} />
      {texto ?? e.texto}
    </span>
  );
}
