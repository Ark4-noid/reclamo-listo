import { Plane } from 'lucide-react';
import { ChipEstado } from '../ui/ChipEstado';
import { Tarjeta } from '../ui/Tarjeta';

type Props = { resumen: string | null };

/** Lo que ya tenemos: la foto del pase. El detalle lo lee el equipo cuando estén los datos. */
export function TarjetaPaseRecibido({ resumen }: Props) {
  return (
    <Tarjeta className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3">
      <span aria-hidden className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
        <Plane className="size-[22px]" />
      </span>
      <div className="grid gap-1">
        <ChipEstado estado="resuelto" texto="Foto recibida" className="justify-self-start" />
        <b className="break-words">{resumen ?? 'Pase de abordar'}</b>
      </div>
    </Tarjeta>
  );
}
