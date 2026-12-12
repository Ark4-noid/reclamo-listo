import { PASOS_BARRA } from './textos';

type Props = {
  /** Paso en curso, de 0 a 3. */
  actual: number;
  /** El paso en curso ya terminó (el reclamo fue enviado). */
  completo?: boolean;
};

/**
 * Indicador de pasos (libro de marca 2.0): cuatro segmentos de 6 px y «Paso 3 de 4 · Tú apruebas».
 * Lo hecho y lo actual van en tinta; el actual mide el doble (se distingue por forma, no por color) y lo que
 * falta va en gris de línea. Sin coral: el coral queda para lo que le toca a la persona.
 * En celular se ve el texto del paso actual; desde 1024 px, los cuatro nombres bajo cada segmento.
 * La lista lleva los cuatro nombres para el lector de pantalla en los dos anchos.
 */
export function BarraPasos({ actual, completo = false }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <ol className="flex gap-1.5" aria-label="Pasos de tu reclamo">
        {PASOS_BARRA.map((nombre, i) => {
          const hecho = i < actual || (completo && i === actual);
          const esActual = i === actual;
          return (
            <li key={nombre} aria-current={esActual ? 'step' : undefined} className={`flex min-w-0 flex-col gap-1.5 ${esActual ? 'flex-[2]' : 'flex-1'}`}>
              <span aria-hidden className={`h-1.5 rounded-full ${i <= actual ? 'bg-primary' : 'bg-line'}`} />
              <span className={`sr-only text-[14px] leading-tight lg:not-sr-only ${esActual ? 'font-bold text-text' : 'text-muted'}`}>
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
