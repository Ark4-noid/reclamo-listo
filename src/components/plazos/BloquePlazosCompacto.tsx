import type { Plazo } from '@/contracts';
import { Kicker } from '@/components/caso/Kicker';
import { ItemPlazo } from './ItemPlazo';
import { plazoMasProximo } from './plazosAprobacion';

type Props = { plazos: readonly Plazo[] };

/**
 * «Tus plazos» compacto para la aprobación: el plazo más próximo con su fecha y, cerrado por defecto, un
 * desplegable nativo (teclado incluido) con todos. Así «Aprobar y enviar» sigue a la vista (EV-21).
 */
export function BloquePlazosCompacto({ plazos }: Props) {
  const proximo = plazoMasProximo(plazos);
  if (!proximo) return null;
  return (
    <section aria-labelledby="bloque-plazos" className="flex flex-col gap-1">
      <Kicker id="bloque-plazos">Tus plazos</Kicker>
      <ul className="flex flex-col gap-2">
        <ItemPlazo plazo={proximo} conFuente={false} />
      </ul>
      {plazos.length > 1 && (
        <details>
          <summary className="rl-enlace cursor-pointer">
            Ver todos tus plazos
          </summary>
          <ul className="flex flex-col gap-2 pt-1">
            {plazos.map(p => <ItemPlazo key={p.id} plazo={p} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
