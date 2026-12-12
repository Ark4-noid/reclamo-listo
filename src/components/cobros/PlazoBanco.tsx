import type { Cobro, Fecha } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';
import { Personaje } from '@/components/marca/Personaje';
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
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-4" aria-labelledby="titulo-plazo">
      {/* Los plazos son de Derechos. */}
      <div className="flex items-center gap-2.5">
        <Personaje agente="derechos" tam={32} />
        <h2 id="titulo-plazo" className="text-xl">Tu plazo con el banco</h2>
      </div>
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
        <a className="rl-enlace" href={norma.fuenteUrl} target="_blank" rel="noopener noreferrer">Ver la ley</a>
      </p>
    </section>
  );
}
