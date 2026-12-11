import { clasesBoton } from '@/components/ui/clasesBoton';
import { BotonCopiar } from '../BotonCopiar';

type Props = { texto: string };

/** El texto ante la autoridad, listo para copiar. Se puede recorrer con el teclado si es largo. */
export function TextoTramite({ texto }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <p
        tabIndex={0}
        className="max-h-96 overflow-y-auto rounded-sm border border-line bg-bg p-3.5 text-[15px] leading-relaxed whitespace-pre-line break-words"
      >
        {texto}
      </p>
      <BotonCopiar texto={texto} etiqueta="Copiar texto" className={clasesBoton({ variante: 'secundario', pequeno: true, className: 'self-start' })} />
    </div>
  );
}
