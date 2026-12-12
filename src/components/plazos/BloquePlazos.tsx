import type { Plazo } from '@/contracts';
import { Kicker } from '@/components/caso/Kicker';
import { ItemPlazo } from './ItemPlazo';
import { plazosVisibles } from './plazosAprobacion';

type Props = {
  plazos: readonly Plazo[];
  /** Enlace a la vista completa (por ejemplo `/plazos/{id}`). */
  href?: string;
};

/**
 * Bloque «Tus plazos» para «Enviado» y otras vistas (06 §7).
 * Muestra solo los plazos con fecha que siguen por delante o que pudieron terminar.
 */
export function BloquePlazos({ plazos, href }: Props) {
  const visibles = plazosVisibles(plazos);
  if (visibles.length === 0) return null;
  return (
    <section aria-labelledby="bloque-plazos" className="flex flex-col gap-2">
      <Kicker id="bloque-plazos">Tus plazos</Kicker>
      <ul className="flex flex-col gap-2">
        {visibles.map(p => <ItemPlazo key={p.id} plazo={p} />)}
      </ul>
      {href && <a href={href} className="rl-enlace self-start">Ver todos tus plazos</a>}
    </section>
  );
}
