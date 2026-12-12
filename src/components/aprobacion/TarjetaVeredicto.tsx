import type { AnalisisDerecho, NormaVista } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { Personaje } from '../marca/Personaje';
import { conMayuscula } from '../textos';
import { ContadorPlazo } from '../ui/ContadorPlazo';

type Props = { derecho: AnalisisDerecho; normas: readonly NormaVista[] };

/** El veredicto solo se afirma cuando el análisis dice que la persona está dentro del plazo. */
export function hayVeredicto(derecho: AnalisisDerecho): boolean {
  return derecho.escenario === 'dentro_de_plazo' || derecho.escenario === 'retracto';
}

/**
 * Tarjeta de veredicto (libro de marca 2.0): Derechos asomado, «Sí, tienes derecho a reclamar.», la explicación
 * que ya escribió el análisis y el contador del plazo. Solo presenta datos que el caso ya trae; no decide nada.
 * Sin barra: el análisis no entrega la fecha en que empezó el plazo.
 */
export function TarjetaVeredicto({ derecho, normas }: Props) {
  if (!hayVeredicto(derecho)) return null;
  const norma = normas.find(n => n.id === derecho.normaPrincipal);
  return (
    <section
      aria-labelledby="titulo-veredicto"
      data-veredicto={derecho.escenario}
      className="rl-card rl-card--protagonista relative mt-8 flex flex-col gap-3 bg-done-bg p-5 lg:p-6"
    >
      <Personaje agente="derechos" tam={88} className="absolute -top-10 right-5" />
      <p className="pr-24 text-[14px] leading-snug font-extrabold text-text">Derechos revisó la ley</p>
      <h2 id="titulo-veredicto" className="text-[2rem] leading-[1.1] text-balance sm:text-4xl">
        Sí, tienes <em>derecho</em> a reclamar.
      </h2>
      <p className="text-base text-pretty">{derecho.explicacionSimple}</p>
      {derecho.fechaLimite && (
        <ContadorPlazo
          grande
          dias={derecho.diasRestantes}
          para={derecho.escenario === 'dentro_de_plazo' ? 'para reclamar' : undefined}
          fecha={`Hasta el ${fechaLarga(derecho.fechaLimite)}`}
          className="border-t border-line pt-3"
        >
          {norma && (
            <a href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">
              {conMayuscula(norma.cita)}
            </a>
          )}
        </ContadorPlazo>
      )}
    </section>
  );
}
