import type { Cobro, Fecha } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';
import { normaVista } from '@/services/tipos/cobro/normas';
import { plazoAclaracion, textoPlazoSinAnio } from '@/services/tipos/cobro/plazos';
import { SUSPENSION } from './textosCobro';

type Props = { cobro: Cobro; hoy: Fecha };

/** «Tu plazo con el banco» (§8, R14): fecha, si es estimación, suspensión condicional y artículo con su fuente. */
export function PlazoBanco({ cobro, hoy }: Props) {
  const plazo = plazoAclaracion(cobro, hoy);
  const vence = plazo?.vence ?? cobro.limite;
  const norma = normaVista('mx-ltosf23-plazo');
  const estimada = plazo?.certeza !== 'confirmada';
  const intro = cobro.via === 'banco' ? 'Pide la aclaración a tu banco' : 'Si prefieres pedir la aclaración a tu banco';
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-4" aria-labelledby="titulo-plazo">
      <h2 id="titulo-plazo" className="font-bold">Tu plazo con el banco</h2>
      {vence && (cobro.anioSupuesto ? (
        <p className="text-[15px]">{intro}. Tu estado de cuenta no muestra el año. {textoPlazoSinAnio(vence, hoy)}</p>
      ) : (
        <p className="text-[15px]">
          {intro}: {estimada ? 'calculamos que tienes' : 'tienes'} hasta el <b>{fechaSinAnio(vence)}</b>
          {estimada ? ' (estimación desde la fecha del cobro; no cierra ninguna vía).' : ' (90 días naturales desde la fecha de corte).'}
        </p>
      ))}
      {cobro.via === 'banco' && <p className="text-[15px]">{SUSPENSION}</p>}
      <p className="text-[15px]">
        <b>{norma.cita.replace(/^a/, 'A')}.</b>{' '}
        <a className="enlace inline-flex min-h-11 items-center" href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer">Ver la ley</a>
      </p>
    </section>
  );
}
