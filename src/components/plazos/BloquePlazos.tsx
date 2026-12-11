import type { Plazo } from '@/contracts';
import { ChipPlazo } from './ChipPlazo';

type Props = {
  plazos: readonly Plazo[];
  /** Enlace a la vista completa (por ejemplo `/plazos/{id}`). */
  href?: string;
};

/**
 * Bloque compacto «Tus plazos» para la aprobación y «Enviado» (06 §7). Lo montan C3 y C4.
 * Muestra solo los plazos con fecha que siguen por delante o que pudieron terminar.
 */
export function BloquePlazos({ plazos, href }: Props) {
  const visibles = plazos.filter(p => p.vence !== null && p.estado !== 'no_aplica' && p.estado !== 'falta_dato');
  if (visibles.length === 0) return null;
  return (
    <section aria-labelledby="bloque-plazos" className="flex flex-col gap-2">
      <h2 id="bloque-plazos" className="text-sm font-bold uppercase tracking-wide text-muted">Tus plazos</h2>
      <ul className="flex flex-col gap-2">
        {visibles.map(p => (
          <li key={p.id} className="rl-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <b>{p.titulo}</b>
              <p className="rl-help">
                {p.textoFecha}
                {p.fuenteUrl && (
                  <> · <a href={p.fuenteUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{p.cita}</a></>
                )}
              </p>
            </div>
            <ChipPlazo plazo={p} />
          </li>
        ))}
      </ul>
      {href && <a href={href} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2">Ver todos tus plazos</a>}
    </section>
  );
}
