import type { Cobro } from '@/contracts';
import { Kicker } from '@/components/caso/Kicker';
import { Personaje } from '@/components/marca/Personaje';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { textoVia } from './textosCobro';

type Props = { cobro: Cobro; ocupado: boolean; alCambiar: (reconoce: 'si' | 'no') => void };

/** «La vía que elegimos» (§8): explica por qué y deja cambiarla. Cambiar de vía recalcula la carta. */
export function TarjetaVia({ cobro, ocupado, alCambiar }: Props) {
  const v = textoVia(cobro);
  return (
    <Tarjeta turno className="flex flex-col gap-2" aria-labelledby="titulo-via" como="section">
      {/* A dónde va el reclamo lo busca el Detective. */}
      <div className="flex items-center gap-2.5">
        <Personaje agente="detective" tam={32} />
        <Kicker como="p">La vía que elegimos</Kicker>
      </div>
      <h2 id="titulo-via" className="text-2xl">{v.titulo}</h2>
      <p className="text-[15px]">{v.texto}</p>
      <button type="button" className="rl-enlace self-start text-left" disabled={ocupado} onClick={() => alCambiar(v.nuevo)}>
        {v.cambiar}
      </button>
    </Tarjeta>
  );
}
