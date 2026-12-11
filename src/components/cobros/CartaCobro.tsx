import { parrafosCarta, type Carta, type NormaVista } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';

type Props = { carta: Carta; nombre: string; normas: readonly NormaVista[] };

/** La carta en papel, con las filas como texto (la captura no viaja) y las fuentes de cada artículo citado. */
export function CartaCobro({ carta, nombre, normas }: Props) {
  return (
    <section className="flex flex-col gap-2" aria-labelledby="titulo-carta-cobro">
      <h2 id="titulo-carta-cobro" className="px-1 text-[13px] font-bold uppercase tracking-[0.08em] text-muted">Tu carta</h2>
      <article data-theme="light" className="rounded-sm border-t-4 border-primary bg-paper px-5 py-6 font-carta text-lg leading-relaxed text-text shadow-sm">
        <p className="text-right">{fechaLarga(carta.fecha)}</p>
        <p className="mt-4 font-bold">{carta.destinatario}</p>
        <p className="mt-1"><span className="font-bold">Asunto:</span> {carta.asunto}</p>
        <div className="mt-5 flex flex-col gap-4">
          {parrafosCarta(carta).map((p, i) => <p key={i} className="break-words">{p}</p>)}
        </div>
        <p className="mt-6">Atentamente,</p>
        <p className="mt-2 font-bold">{nombre}</p>
      </article>
      <ul className="flex flex-col gap-1 px-1 text-[15px] text-muted">
        {normas.map(n => (
          <li key={n.id}>
            Cita el {n.cita}.{' '}
            <a className="enlace inline-flex min-h-11 items-center" href={n.fuenteUrl} target="_blank" rel="noopener noreferrer">Fuente oficial</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
