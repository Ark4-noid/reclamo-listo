import { ExternalLink } from 'lucide-react';
import { clasesBoton } from '@/components/ui/clasesBoton';

type Props = { url: string; nombre: string };

/** «Ir a Concilianet»: el portal de la autoridad, en otra pestaña para no sacar a la persona de su caso. */
export function BotonPortal({ url, nombre }: Props) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={clasesBoton({ bloque: true })}>
      <ExternalLink aria-hidden />
      Ir a {nombre}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}
