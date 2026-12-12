import { ShieldCheck } from 'lucide-react';
import { parrafosCarta, type Carta, type Pais } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { HojaPapel } from './ui/HojaPapel';
import { comprobante } from './textos';

/** null en el nombre: todavía no lo escribe, la firma muestra «[Tu nombre]». */
export type Firma = { nombre: string | null; correo: string | null };

type Props = {
  carta: Carta; firma: Firma; pais: Pais;
  /** El documento del tipo de caso («pase de abordar»); por defecto, el ticket o la boleta del país. */
  documento?: string;
};

/** La carta como hoja (siempre clara) y el sello de revisión debajo. */
export function HojaCarta({ carta, firma, pais, documento }: Props) {
  const doc = documento ?? comprobante(pais);
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-carta">
      <h2 id="titulo-carta" className="sr-only">Tu carta</h2>

      <HojaPapel className="rl-carta-3d flex flex-col gap-4 break-words">
        <p className="border-b-[1.5px] border-primary pb-2.5 text-right font-sans text-[15px] text-muted">{fechaLarga(carta.fecha)}</p>
        <div>
          <p className="font-bold">{carta.destinatario}</p>
          <p className="mt-1"><span className="font-bold">Asunto:</span> {carta.asunto}</p>
        </div>
        {parrafosCarta(carta).map((parrafo, i) => <p key={i}>{parrafo}</p>)}
        <div className="mt-4" data-firma>
          {firma.nombre !== null ? (
            <p className="font-semibold">{firma.nombre}</p>
          ) : (
            <p className="font-semibold"><span className="rounded-xs bg-turn-bg px-1 text-turn-fg">[Tu nombre]</span></p>
          )}
          {firma.correo !== null && <p className="break-all">{firma.correo}</p>}
        </div>
      </HojaPapel>

      <p className="flex items-start gap-2 text-[15px] font-semibold text-done-fg">
        <ShieldCheck aria-hidden className="mt-0.5 size-[18px] flex-none" strokeWidth={2} />
        <span>
          {carta.editadaPorLaPersona ? (
            <><span className="font-bold">Editada por ti</span> · datos iguales a tu {doc} · ley verificada</>
          ) : carta.origen === 'redactor' ? (
            <><span className="font-bold">Revisada:</span> tono respetuoso · datos iguales a tu {doc} · ley verificada</>
          ) : (
            <><span className="font-bold">Carta estándar</span> · datos iguales a tu {doc} · ley verificada</>
          )}
        </span>
      </p>
    </section>
  );
}
