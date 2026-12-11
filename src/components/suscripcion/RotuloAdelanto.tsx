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
    <p className="aviso-ambar">
      <span aria-hidden>⏩ </span>
      <span className="font-semibold">{rotulo.texto}</span>
      {conFechaReal && <span className="block">{rotulo.enLaVidaReal}</span>}
    </p>
  );
}
