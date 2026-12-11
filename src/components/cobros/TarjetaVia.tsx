import type { Cobro } from '@/contracts';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { textoVia } from './textosCobro';

type Props = { cobro: Cobro; ocupado: boolean; alCambiar: (reconoce: 'si' | 'no') => void };

/** «La vía que elegimos» (§8): explica por qué y deja cambiarla. Cambiar de vía recalcula la carta. */
export function TarjetaVia({ cobro, ocupado, alCambiar }: Props) {
  const v = textoVia(cobro);
  return (
    <Tarjeta turno className="flex flex-col gap-2" aria-labelledby="titulo-via" como="section">
      <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">La vía que elegimos</p>
      <h2 id="titulo-via" className="text-xl font-bold">{v.titulo}</h2>
      <p className="text-[15px]">{v.texto}</p>
      <button type="button" className="enlace min-h-11 self-start text-left" disabled={ocupado} onClick={() => alCambiar(v.nuevo)}>
        {v.cambiar}
      </button>
    </Tarjeta>
  );
}
