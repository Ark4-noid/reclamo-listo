import type { NormaVista } from '@/contracts';
import { conMayuscula } from './textos';

type Props = { norma: NormaVista };

/** Una norma citada: la cita, su resumen y el enlace a la fuente. Los textos vienen del caso y no se tocan. */
export function FichaNorma({ norma }: Props) {
  return (
    <li className="rounded-lg border border-line bg-surface-2 p-3.5">
      <p className="font-bold">{conMayuscula(norma.cita)}</p>
      <p className="mt-1">{norma.resumen}</p>
      <a href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">Ver la ley</a>
    </li>
  );
}
