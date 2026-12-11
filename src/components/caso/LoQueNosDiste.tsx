import { Kicker } from './Kicker';

type Props = {
  /** Lo que la persona contó (escrito o transcrito). Null mientras la nota de voz no se transcribe. */
  relato: string | null;
  comprobante: 'ticket' | 'boleta';
};

/** «Lo que nos diste» (boceto, pantalla 4): la foto del comprobante, dibujada, y el relato entre comillas. */
export function LoQueNosDiste({ relato, comprobante }: Props) {
  return (
    <section aria-labelledby="titulo-nos-diste" className="rl-card flex flex-col gap-2.5 p-4 lg:p-5">
      <Kicker id="titulo-nos-diste">Lo que nos diste</Kicker>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3.5">
        {/* Miniatura dibujada: la foto no se vuelve a descargar para mostrarla aquí. Siempre clara, como un papel. */}
        <div
          data-theme="light"
          aria-hidden
          className="grid h-24 w-[76px] content-start gap-[5px] rounded-[8px] border border-line bg-paper px-[7px] py-2 shadow-sm"
        >
          <i className="h-[5px] w-3/5 rounded-[2px] bg-control" />
          <i className="h-1 rounded-[2px] bg-line" />
          <i className="h-1 w-4/5 rounded-[2px] bg-line" />
          <i className="h-1 w-[55%] rounded-[2px] bg-line" />
          <i className="h-1 rounded-[2px] bg-line" />
          <i className="ml-auto h-1 w-2/5 rounded-[2px] bg-control" />
        </div>
        <div className="flex min-w-0 flex-col gap-1 text-[15px]">
          <p className="font-bold">Foto de tu {comprobante}</p>
          {relato
            ? <p className="line-clamp-6 break-words text-muted italic">«{relato}»</p>
            : <p className="text-muted">Tu nota de voz</p>}
        </div>
      </div>
    </section>
  );
}
