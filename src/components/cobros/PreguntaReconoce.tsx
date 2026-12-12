import { ChevronRight } from 'lucide-react';
import type { RespuestasDatos } from '@/contracts';
import { BurbujaFlujo } from '@/components/flujos/BurbujaFlujo';
import { OPCIONES_RECONOCE } from './textosCobro';

type Reconoce = NonNullable<RespuestasDatos['reconoceComercio']>;
type Props = { comercio: string; ocupado: boolean; alElegir: (valor: Reconoce) => void };

/**
 * FALTA_RECONOCE_COMERCIO (§7): tres opciones, con la salida «No estoy seguro».
 * Pregunta el Detective: de la respuesta depende a dónde va el reclamo (al comercio o al banco).
 */
export function PreguntaReconoce({ comercio, ocupado, alElegir }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <BurbujaFlujo agente="detective" idTitulo="titulo-reconoce" pregunta={<>¿Le compraste algo a <em>{comercio}</em>?</>} />
      <fieldset className="flex flex-col gap-3" disabled={ocupado} aria-labelledby="titulo-reconoce">
        {OPCIONES_RECONOCE.map(o => (
          <button key={o.valor} type="button" onClick={() => alElegir(o.valor)}
            className="flex min-h-16 w-full items-center gap-3 rounded-lg border-2 border-control bg-surface p-4 text-left hover:bg-surface-2">
            <span className="flex flex-1 flex-col">
              <b>{o.titulo}</b>
              <span className="text-[15px] text-muted">{o.detalle}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </button>
        ))}
      </fieldset>
    </div>
  );
}
