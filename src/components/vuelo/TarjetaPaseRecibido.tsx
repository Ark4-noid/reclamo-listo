import { Personaje, colorPersonaje } from '../marca/Personaje';
import { ChipEstado } from '../ui/ChipEstado';
import { Tarjeta } from '../ui/Tarjeta';

type Props = { resumen: string | null };

/** Lo que ya tenemos: la foto del pase, que recibió el Lector. El detalle lo lee el equipo cuando estén los datos. */
export function TarjetaPaseRecibido({ resumen }: Props) {
  return (
    <Tarjeta className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-3">
      <span
        aria-hidden
        className="grid size-12 place-items-center rounded-full"
        style={{ background: colorPersonaje('lector').tinte }}
      >
        <Personaje agente="lector" tam={42} />
      </span>
      <div className="grid gap-1">
        <ChipEstado estado="resuelto" texto="Foto recibida" className="justify-self-start" />
        <b className="break-words">{resumen ?? 'Pase de abordar'}</b>
      </div>
    </Tarjeta>
  );
}
