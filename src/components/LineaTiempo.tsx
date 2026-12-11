import { Check, Circle, Hourglass } from 'lucide-react';

export type HitoLinea = {
  estado: 'hecho' | 'pendiente' | 'eventual';
  cuando: string;
  texto: string;
};

type Props = { hitos: readonly HitoLinea[] };

export function LineaTiempo({ hitos }: Props) {
  return (
    <ol className="bloque flex flex-col gap-4">
      {hitos.map(hito => (
        <li key={hito.cuando} className="flex items-start gap-3">
          <span
            aria-hidden
            className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${hito.estado === 'hecho' ? 'bg-acento text-on-primary' : hito.estado === 'pendiente' ? 'bg-ambar-suave text-ambar' : 'bg-fondo text-tinta-suave'}`}
          >
            {hito.estado === 'hecho' && <Check className="size-4.5" strokeWidth={3} />}
            {hito.estado === 'pendiente' && <Hourglass className="size-4" />}
            {hito.estado === 'eventual' && <Circle className="size-4" />}
          </span>
          <p className="min-w-0 break-words">
            <span className="block font-semibold">{hito.cuando}</span>
            <span className={hito.estado === 'eventual' ? 'text-tinta-suave' : ''}>{hito.texto}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
