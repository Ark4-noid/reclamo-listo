import { ExternalLink } from 'lucide-react';
import type { VistaCompensacion } from '@/services/vuelos/vista';
import { Kicker } from '../caso/Kicker';
import { Tarjeta } from '../ui/Tarjeta';

type Props = { vista: VistaCompensacion; id?: string };

/**
 * La cifra (07 §6): «Podrías tener derecho a al menos», el monto, qué es, la fórmula y la ley con su
 * fuente. Sin cifra, explica por qué. Nunca «te deben».
 */
export function TarjetaCompensacion({ vista, id = 'titulo-compensacion' }: Props) {
  const { cifra, explicacion, ademas, fundamentos } = vista;
  const principal = fundamentos.find(f => f.id !== 'mx-lac47bis-pago') ?? fundamentos[0];
  return (
    <Tarjeta como="section" aria-labelledby={id} className="grid gap-3" data-compensacion={cifra ? 'con-cifra' : 'sin-cifra'}>
      {cifra ? (
        <>
          <Kicker id={id} como="h2">{cifra.etiqueta}</Kicker>
          <p className="font-display text-[44px] leading-none font-extrabold tracking-tight text-primary lg:text-[52px]" data-cifra>
            {cifra.monto}
          </p>
          <p>{cifra.complemento}</p>
          <p className="justify-self-start rounded-sm bg-surface-2 px-3 py-2 font-mono text-[15px] font-semibold break-words" data-formula>
            {cifra.formula}
          </p>
        </>
      ) : (
        <>
          <Kicker id={id} como="h2">Lo que dice la ley</Kicker>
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
          <a href={principal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="enlace inline-flex items-center gap-1">
            Ver la ley
            <ExternalLink aria-hidden className="size-4" />
            <span className="sr-only">(abre el texto oficial en otra pestaña)</span>
          </a>
        </p>
      )}
    </Tarjeta>
  );
}
