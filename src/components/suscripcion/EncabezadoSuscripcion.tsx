import { Check } from 'lucide-react';
import { PASOS_BARRA_SUSCRIPCION } from './textosSuscripcion';

type Props = {
  servicio: string | null;
  /** Paso en curso, de 0 a 3. */
  actual: number;
  completo?: boolean;
};

export function EncabezadoSuscripcion({ servicio, actual, completo = false }: Props) {
  return (
    <header className="sticky top-0 z-10 border-b border-borde bg-papel/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-2.5 px-4 pb-2.5 pt-3">
        <p className="truncate text-lg font-semibold">{servicio ? `Tu suscripción a ${servicio}` : 'Tu suscripción'}</p>
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Pasos de tu registro">
          {PASOS_BARRA_SUSCRIPCION.map((nombre, i) => {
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
      </div>
    </header>
  );
}
