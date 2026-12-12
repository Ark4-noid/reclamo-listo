import { Check } from 'lucide-react';
import { Tarjeta } from '../ui/Tarjeta';
import type { HitoSuscripcion } from './textosSuscripcion';

type Props = {
  hitos: readonly HitoSuscripcion[];
  /** El paso pendiente espera a la persona (falta su correo): solo entonces va en coral. */
  teToca?: boolean;
};

/**
 * Hoy · el día del aviso · el día del cobro, como una línea vertical. Lo hecho va en verde sólido con visto y
 * tramo verde; el paso actual, con aro de tinta (coral si le toca a la persona); lo eventual, punteado.
 * El estado nunca va solo por color: cada punto lleva su forma y cada paso, su texto.
 */
export function LineaTiempoSuscripcion({ hitos, teToca = false }: Props) {
  return (
    <Tarjeta como="section" aria-label="Qué pasa y cuándo">
      <ol className="grid">
        {hitos.map((hito, i) => {
          const ultimo = i === hitos.length - 1;
          return (
            <li key={i} data-hito={hito.estado} className={`relative grid grid-cols-[24px_minmax(0,1fr)] gap-3 ${ultimo ? '' : 'pb-5'}`}>
              {!ultimo && (
                <span aria-hidden className={`absolute top-6 bottom-0 left-[11px] w-0.5 ${hito.estado === 'hecho' ? 'bg-done-fg' : 'bg-line'}`} />
              )}
              {hito.estado === 'hecho' && (
                <span aria-hidden className="grid size-6 place-items-center rounded-full bg-done-fg text-surface">
                  <Check className="size-3.5" strokeWidth={3.5} />
                </span>
              )}
              {hito.estado === 'pendiente' && (
                <span aria-hidden className={`grid size-6 place-items-center rounded-full border-2 bg-surface ${teToca ? 'border-accent' : 'border-text'}`}>
                  <span className={`size-2.5 rounded-full ${teToca ? 'bg-accent' : 'bg-text'}`} />
                </span>
              )}
              {hito.estado === 'eventual' && (
                <span aria-hidden className="size-6 rounded-full border-2 border-dashed border-control bg-surface" />
              )}
              <p className="min-w-0 break-words">
                <b className="block">{hito.cuando}</b>
                <span className="text-[15px] text-muted">{hito.texto}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </Tarjeta>
  );
}
