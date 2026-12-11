import { ChevronRight } from 'lucide-react';
import type { RespuestasDatos } from '@/contracts';
import { OPCIONES_RECONOCE } from './textosCobro';

type Reconoce = NonNullable<RespuestasDatos['reconoceComercio']>;
type Props = { comercio: string; ocupado: boolean; alElegir: (valor: Reconoce) => void };

/** FALTA_RECONOCE_COMERCIO (§7): tres opciones, con la salida «No estoy seguro». */
export function PreguntaReconoce({ comercio, ocupado, alElegir }: Props) {
  return (
    <fieldset className="flex flex-col gap-3" disabled={ocupado}>
      <legend className="mb-3 text-2xl font-bold text-balance">¿Le compraste algo a {comercio}?</legend>
      {OPCIONES_RECONOCE.map(o => (
        <button key={o.valor} type="button" onClick={() => alElegir(o.valor)}
          className="rl-card flex min-h-14 w-full items-center gap-3 p-4 text-left hover:border-primary focus-visible:outline-focus">
          <span className="flex flex-1 flex-col">
            <b>{o.titulo}</b>
            <span className="text-[15px] text-muted">{o.detalle}</span>
          </span>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </button>
      ))}
    </fieldset>
  );
}
