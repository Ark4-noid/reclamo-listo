import { BarraPasos } from './BarraPasos';

type Props = {
  tienda: string | null;
  paso: number;
  completo?: boolean;
};

export function EncabezadoCaso({ tienda, paso, completo }: Props) {
  return (
    <header className="sticky top-0 z-10 border-b border-borde bg-papel/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-2.5 px-4 pb-2.5 pt-3">
        <p className="truncate text-lg font-semibold">{tienda ? `Reclamo a ${tienda}` : 'Tu reclamo'}</p>
        <BarraPasos actual={paso} completo={completo} />
      </div>
    </header>
  );
}
