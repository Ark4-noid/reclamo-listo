import { parrafosCarta, type Carta, type NormaVista } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { Kicker } from '@/components/caso/Kicker';
import { Personaje } from '@/components/marca/Personaje';
import { HojaPapel } from '@/components/ui/HojaPapel';

type Props = { carta: Carta; nombre: string; normas: readonly NormaVista[] };

/** La carta en la hoja de papel, con las filas como texto (la captura no viaja) y las fuentes de cada artículo citado. */
export function CartaCobro({ carta, nombre, normas }: Props) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-carta-cobro">
      <div className="flex items-center gap-2.5 px-1">
        <Personaje agente="redactor" tam={32} />
        <Kicker id="titulo-carta-cobro">Tu carta</Kicker>
      </div>
      <HojaPapel className="break-words">
        <p className="text-right font-sans text-[15px] text-muted">{fechaLarga(carta.fecha)}</p>
        <p className="mt-4 font-bold">{carta.destinatario}</p>
        <p className="mt-1"><span className="font-bold">Asunto:</span> {carta.asunto}</p>
        <div className="mt-5 flex flex-col gap-4">
          {parrafosCarta(carta).map((p, i) => <p key={i} className="break-words">{p}</p>)}
        </div>
        <p className="mt-6">Atentamente,</p>
        <p className="mt-2 font-bold">{nombre}</p>
      </HojaPapel>
      <ul className="flex flex-col gap-1 px-1 text-[15px] text-muted">
        {normas.map(n => (
          <li key={n.id}>
            Cita el {n.cita}.{' '}
            <a className="rl-enlace" href={n.fuenteUrl} target="_blank" rel="noopener noreferrer">Fuente oficial</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
