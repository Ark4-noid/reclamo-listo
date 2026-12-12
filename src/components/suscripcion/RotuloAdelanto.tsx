import { FastForward } from 'lucide-react';
import type { Aviso } from '@/contracts';
import { rotuloAdelanto } from './textosSuscripcion';

type Props = {
  aviso: Aviso | null;
  /** Agrega cuándo sería el aviso sin adelantar. */
  conFechaReal?: boolean;
};

/** Solo con el aviso adelantado: dice que el tiempo se acortó para la demostración. */
export function RotuloAdelanto({ aviso, conFechaReal = false }: Props) {
  const rotulo = rotuloAdelanto(aviso);
  if (!rotulo) return null;
  return (
    <p className="rl-aviso rl-aviso--turn flex items-start gap-2">
      <FastForward aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0">
        <span className="font-bold">{rotulo.texto}</span>
        {conFechaReal && <span className="block">{rotulo.enLaVidaReal}</span>}
      </span>
    </p>
  );
}
