import { Clock } from 'lucide-react';
import type { NormaVista } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { conMayuscula } from '../textos';
import { Kicker } from './Kicker';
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

/** «Tus plazos» (con la función de plazos). Sin plazos, no se muestra nada. */
export function TusPlazos({ plazos, normas }: Props) {
  if (plazos.length === 0) return null;
  return (
    <section aria-labelledby="titulo-plazos" className="flex flex-col gap-2.5">
      <Kicker id="titulo-plazos">Tus plazos</Kicker>
      <ul className="flex flex-col gap-2.5">
        {plazos.map(p => {
          const norma = normas.find(n => n.id === p.norma);
          return (
            <li key={p.clave} className="rl-card flex flex-wrap items-center justify-between gap-3 p-4 lg:p-5">
              <div className="min-w-0">
                <p className="font-bold">{p.titulo}</p>
                <p className="text-[15px] text-muted">
                  {cuando(p)}
                  {norma && (
                    <>
                      {' · '}
                      <a href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-4">
                        {conMayuscula(norma.cita)}
                      </a>
                    </>
                  )}
                </p>
                {p.certeza !== 'confirmada' && <p className="text-[15px] text-muted">Estimación: no contamos feriados.</p>}
              </div>
              {p.diasRestantes !== null && p.diasRestantes > 0 && (
                <ChipEstado
                  estado="enviado"
                  icono={Clock}
                  texto={p.diasRestantes === 1 ? 'Queda 1 día' : `Quedan ${p.diasRestantes} días`}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
