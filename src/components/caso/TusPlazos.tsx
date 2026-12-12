import type { NormaVista } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { ContadorPlazo } from '@/components/ui/ContadorPlazo';
import { conMayuscula } from '../textos';
import type { PlazoVisible } from './plazosVisibles';

type Props = {
  plazos: readonly PlazoVisible[];
  /** Normas del caso: cada plazo citado lleva su fuente. */
  normas: readonly NormaVista[];
};

function cuando(p: PlazoVisible): string {
  const fecha = fechaLarga(p.vence);
  if (p.certeza === 'minimo_legal') return `Al menos hasta el ${fecha}`;
  if (p.certeza === 'estimada') return `Hasta el ${fecha}, según nuestra estimación`;
  return `Hasta el ${fecha}`;
}

/**
 * «Tus plazos» (con la función de plazos). Cada plazo es un contador del libro: «Te quedan N días», la fecha
 * con su certeza, la barra si el caso trae el inicio del plazo y el enlace a la ley. Sin plazos, no se muestra nada.
 */
export function TusPlazos({ plazos, normas }: Props) {
  if (plazos.length === 0) return null;
  return (
    <section aria-labelledby="titulo-plazos" className="flex flex-col gap-2.5">
      <h2 id="titulo-plazos" className="text-[22px] leading-tight">Tus plazos</h2>
      <ul className="flex flex-col gap-2.5">
        {plazos.map(p => {
          const norma = normas.find(n => n.id === p.norma);
          return (
            <li key={p.clave} className="rl-card p-4 lg:p-5">
              <ContadorPlazo
                titulo={p.titulo}
                dias={p.diasRestantes}
                fecha={cuando(p)}
                nota={p.certeza !== 'confirmada' ? 'Estimación: no contamos feriados.' : undefined}
                desde={p.desde}
                vence={p.vence}
                estado={p.estado}
              >
                {norma && (
                  <a href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">
                    {conMayuscula(norma.cita)}
                  </a>
                )}
              </ContadorPlazo>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
