import { BookOpen, Compass, Headphones, PenLine, Receipt, Search, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { AgenteId } from '@/contracts';

// Íconos de la marca para cada integrante del equipo (boceto, pantalla 4), en lugar de emojis.
const ICONOS: Readonly<Record<AgenteId, LucideIcon>> = {
  coordinador: Compass,
  lector: Receipt,
  escucha: Headphones,
  derechos: BookOpen,
  detective: Search,
  redactor: PenLine,
  revisor: ShieldCheck,
};

type Props = { agente: AgenteId; className?: string };

export function IconoAgente({ agente, className = 'size-[22px]' }: Props) {
  const Icono = ICONOS[agente];
  return <Icono aria-hidden className={className} strokeWidth={2} />;
}
