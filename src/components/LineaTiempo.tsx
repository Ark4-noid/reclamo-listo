import { Bell, Check, FileText } from 'lucide-react';

export type HitoLinea = {
  estado: 'hecho' | 'pendiente' | 'eventual';
  cuando: string;
  texto: string;
};

type Props = { hitos: readonly HitoLinea[]; etiqueta?: string };

const PUNTO: Readonly<Record<HitoLinea['estado'], string>> = {
  hecho: 'bg-done-bg text-done-fg',
  pendiente: 'bg-accent text-on-accent',
  eventual: 'bg-surface-2 text-muted',
};

const ICONO = { hecho: Check, pendiente: Bell, eventual: FileText } as const;

/** Línea de tiempo del boceto (.tl): lo hecho en verde, lo próximo en maíz, lo eventual en gris. */
export function LineaTiempo({ hitos, etiqueta = 'Qué pasa ahora' }: Props) {
  return (
    <ol aria-label={etiqueta} className="rl-card flex flex-col p-4 lg:p-5">
      {hitos.map((hito, i) => {
        const Icono = ICONO[hito.estado];
        const ultimo = i === hitos.length - 1;
        return (
          <li key={hito.cuando} className={`relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 ${ultimo ? '' : 'pb-4'}`}>
            {!ultimo && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-line" />}
            <span aria-hidden className={`grid size-7 place-items-center rounded-full ${PUNTO[hito.estado]}`}>
              <Icono className="size-4" strokeWidth={2.5} />
            </span>
            <p className="min-w-0 break-words">
              <b className="block">{hito.cuando}</b>
              <span className="text-[15px] text-muted">{hito.texto}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
