import { AlarmClock, CircleHelp, Clock, History } from 'lucide-react';
import type { Plazo } from '@/contracts';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { textoChip } from './textosPlazos';

/** Urgencia de un plazo: ícono, palabra y color juntos. Un plazo que ya pasó va en gris, nunca en rojo. */
export function ChipPlazo({ plazo }: { plazo: Plazo }) {
  const texto = textoChip(plazo);
  switch (plazo.estado) {
    case 'por_vencer': return <ChipEstado estado="te-toca" icono={AlarmClock} texto={texto} />;
    case 'falta_dato': return <ChipEstado estado="te-toca" icono={CircleHelp} texto={texto} />;
    case 'vencido':
    case 'pudo_terminar':
    case 'no_aplica': return <ChipEstado estado="inactivo" icono={History} texto={texto} />;
    default: return <ChipEstado estado="enviado" icono={Clock} texto={texto} />;
  }
}
