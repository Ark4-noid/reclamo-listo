import { TriangleAlert } from 'lucide-react';

type Props = { texto: string };

/** Recuadro ámbar: todo depende de que la causa sea de la aerolínea (07 §2, R12). */
export function AvisoCondicion({ texto }: Props) {
  const [primera, ...resto] = texto.split('. ');
  return (
    <p className="rl-aviso rl-aviso--turn grid grid-cols-[20px_minmax(0,1fr)] gap-2" data-condicion>
      <TriangleAlert aria-hidden className="mt-0.5 size-5" />
      <span>
        <b>{primera}{resto.length > 0 ? '.' : ''}</b>{resto.length > 0 ? ` ${resto.join('. ')}` : ''}
      </span>
    </p>
  );
}
