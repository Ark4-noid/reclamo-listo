import { Check } from 'lucide-react';
import { PASOS_BARRA } from './textos';

type Props = {
  /** Paso en curso, de 0 a 3. */
  actual: number;
  /** El paso en curso ya terminó (el reclamo fue enviado). */
  completo?: boolean;
};

export function BarraPasos({ actual, completo = false }: Props) {
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Pasos de tu reclamo">
      {PASOS_BARRA.map((nombre, i) => {
        const hecho = i < actual || (completo && i === actual);
        const enCurso = i === actual && !completo;
        return (
          <li key={nombre} aria-current={enCurso ? 'step' : undefined} className="flex flex-col gap-1">
            <span className={`h-1.5 rounded-full ${hecho || enCurso ? 'bg-acento' : 'bg-borde'}`} />
            <span className={`flex items-start gap-1 text-[13px] leading-tight ${enCurso ? 'font-semibold text-tinta' : 'text-tinta-suave'}`}>
              {hecho && <Check aria-hidden className="mt-px size-3.5 shrink-0 text-acento" strokeWidth={3} />}
              <span>
                {nombre}
                {hecho && <span className="sr-only"> (hecho)</span>}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
