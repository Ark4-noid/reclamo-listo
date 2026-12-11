import { PASOS_BARRA } from './textos';

type Props = {
  /** Paso en curso, de 0 a 3. */
  actual: number;
  /** El paso en curso ya terminó (el reclamo fue enviado). */
  completo?: boolean;
};

/**
 * Barra de cuatro pasos (docs/spec/v2/02-ui-responsiva.md §4). En celular se ve «Paso 3 de 4 · Tú apruebas»;
 * desde 1024 px, los cuatro nombres. La lista lleva los cuatro nombres para el lector de pantalla en los dos anchos.
 */
export function BarraPasos({ actual, completo = false }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Pasos de tu reclamo">
        {PASOS_BARRA.map((nombre, i) => {
          const hecho = i < actual || (completo && i === actual);
          const esActual = i === actual;
          return (
            <li key={nombre} aria-current={esActual ? 'step' : undefined} className="flex min-w-0 flex-col gap-1.5">
              <span
                aria-hidden
                className={`h-1.5 rounded-full ${i < actual ? 'bg-primary' : esActual ? 'bg-accent' : 'bg-line'}`}
              />
              <span
                className={`sr-only text-[14px] leading-tight lg:not-sr-only ${esActual ? 'font-bold text-text' : 'text-muted'}`}
              >
                {nombre}
                {hecho && <span className="sr-only"> (hecho)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p aria-hidden className="text-[14px] leading-tight text-muted lg:hidden">
        Paso {actual + 1} de {PASOS_BARRA.length} · <b className="text-text">{PASOS_BARRA[actual]}</b>
      </p>
    </div>
  );
}
