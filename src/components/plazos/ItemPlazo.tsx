import type { Plazo } from '@/contracts';
import { ChipPlazo } from './ChipPlazo';

type Props = { plazo: Plazo; conFuente?: boolean };

/** Un plazo de «Tus plazos»: título, fecha, chip y, si se pide, la ley citada con su fuente. */
export function ItemPlazo({ plazo: p, conFuente = true }: Props) {
  return (
    <li className="rl-card flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <b>{p.titulo}</b>
        <p className="rl-help">{p.textoFecha}</p>
        {conFuente && p.fuenteUrl && (
          // Área de toque de 44 px (EV-24): el enlace no va en línea con el texto.
          <a href={p.fuenteUrl} target="_blank" rel="noopener noreferrer"
            className="rl-help inline-flex min-h-11 items-center underline underline-offset-2">{p.cita}</a>
        )}
      </div>
      <ChipPlazo plazo={p} />
    </li>
  );
}
