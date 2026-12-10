import type { NormaVista } from '@/contracts';
import { conMayuscula } from './textos';

type Props = { norma: NormaVista };

export function FichaNorma({ norma }: Props) {
  return (
    <li className="rounded-xl border border-borde border-l-4 border-l-acento bg-fondo p-3">
      <p className="font-semibold">{conMayuscula(norma.cita)}</p>
      <p className="mt-1">{norma.resumen}</p>
      <a href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer" className="enlace">Ver la ley</a>
    </li>
  );
}
