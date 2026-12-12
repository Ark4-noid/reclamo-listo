import { ChevronDown, ExternalLink } from 'lucide-react';
import type { VistaCompensacion } from '@/services/vuelos/vista';
import { Kicker } from '../caso/Kicker';
import { Personaje } from '../marca/Personaje';
import { Tarjeta } from '../ui/Tarjeta';

type Props = { vista: VistaCompensacion; id?: string };

/**
 * La cifra (07 §6): «Podrías tener derecho a al menos», el monto, qué es, la fórmula y la ley con su
 * fuente. Sin cifra, explica por qué. Nunca «te deben».
 * La cifra va en serif 400 y la fórmula, un nivel más abajo, en «Cómo lo calculamos» (evaluación, fila 87).
 * La calcula Derechos: su personaje acompaña el rótulo.
 */
export function TarjetaCompensacion({ vista, id = 'titulo-compensacion' }: Props) {
  const { cifra, explicacion, ademas, fundamentos } = vista;
  const principal = fundamentos.find(f => f.id !== 'mx-lac47bis-pago') ?? fundamentos[0];
  return (
    <Tarjeta como="section" aria-labelledby={id} className="grid gap-3" data-compensacion={cifra ? 'con-cifra' : 'sin-cifra'}>
      {cifra ? (
        <>
          <div className="flex items-center gap-2.5">
            <Personaje agente="derechos" tam={32} />
            <Kicker id={id} como="h2">{cifra.etiqueta}</Kicker>
          </div>
          <p className="rl-cifra text-[44px] lg:text-[52px]" data-cifra>
            {cifra.monto}
          </p>
          <p>{cifra.complemento}</p>
          <details className="group">
            <summary className="rl-enlace cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden">
              Cómo lo calculamos
              <ChevronDown aria-hidden className="size-[18px] shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-1 inline-block rounded-sm bg-surface-2 px-3 py-2 font-mono text-[15px] break-words" data-formula>
              {cifra.formula}
            </p>
          </details>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2.5">
            <Personaje agente="derechos" tam={32} />
            <Kicker id={id} como="h2">Lo que dice la ley</Kicker>
          </div>
          {explicacion && <p className="text-lg">{explicacion}</p>}
        </>
      )}
      {ademas.length > 0 && (
        <ul className="grid gap-1.5 text-[15px] text-muted">
          {ademas.map(a => <li key={a}>{a}</li>)}
        </ul>
      )}
      {principal && (
        <p className="rl-help">
          <b className="text-text">{principal.titulo}.</b>{' '}
          <a href={principal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="rl-enlace gap-1">
            Ver la ley
            <ExternalLink aria-hidden className="size-4" />
            <span className="sr-only">(abre el texto oficial en otra pestaña)</span>
          </a>
        </p>
      )}
    </Tarjeta>
  );
}
