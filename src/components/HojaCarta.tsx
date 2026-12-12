import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { parrafosCarta, type Carta, type Pais } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { NotaAgente } from './marca/NotaAgente';
import { Personaje } from './marca/Personaje';
import { HojaPapel } from './ui/HojaPapel';
import { comprobante } from './textos';

/** null en el nombre: todavía no lo escribe, la firma muestra «[Tu nombre]». */
export type Firma = { nombre: string | null; correo: string | null };

type Props = {
  carta: Carta; firma: Firma; pais: Pais;
  /** El documento del tipo de caso («pase de abordar»); por defecto, el ticket o la boleta del país. */
  documento?: string;
  /**
   * Datos del caso (fecha, monto) que se resaltan si la carta los trae escritos tal cual. Solo pinta:
   * si un valor no aparece literal en un párrafo, no se marca nada.
   */
  resaltar?: readonly string[];
};

/** Marca con <mark> la primera aparición de cada valor dentro del párrafo. */
export function conResaltado(parrafo: string, valores: readonly string[]): ReactNode {
  const cortes = valores
    .filter(v => v.length >= 3)
    .map(v => ({ v, i: parrafo.indexOf(v) }))
    .filter(c => c.i >= 0)
    .sort((a, b) => a.i - b.i);
  const partes: ReactNode[] = [];
  let desde = 0;
  for (const { v, i } of cortes) {
    if (i < desde) continue; // se pisa con el anterior
    partes.push(parrafo.slice(desde, i), <mark key={i}>{v}</mark>);
    desde = i + v.length;
  }
  if (partes.length === 0) return parrafo;
  partes.push(parrafo.slice(desde));
  return partes;
}

/**
 * La carta como hoja (libro de marca 2.0): blanca en los dos modos, en Source Serif, sin giro ni entrada en 3D,
 * con el Revisor asomado arriba a la derecha, fuera del texto. Debajo, lo que revisó.
 */
export function HojaCarta({ carta, firma, pais, documento, resaltar = [] }: Props) {
  const doc = documento ?? comprobante(pais);
  const revisada = carta.origen === 'redactor' && !carta.editadaPorLaPersona;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-carta">
      <h2 id="titulo-carta" className="sr-only">Tu carta</h2>

      <div className="relative mt-9">
        <Personaje agente="revisor" tam={72} className="absolute -top-9 right-5 lg:right-10" />
        <HojaPapel className="flex flex-col gap-4 break-words">
          <p className="pr-24 font-sans text-[15px] leading-snug text-muted lg:pr-28">{fechaLarga(carta.fecha)}</p>
          <div>
            <p className="font-bold">{carta.destinatario}</p>
            <p className="mt-1"><span className="font-bold">Asunto:</span> {carta.asunto}</p>
          </div>
          {parrafosCarta(carta).map((parrafo, i) => <p key={i}>{conResaltado(parrafo, resaltar)}</p>)}
          <div className="mt-4" data-firma>
            {firma.nombre !== null ? (
              <p className="font-semibold">{firma.nombre}</p>
            ) : (
              <p className="font-semibold"><span className="rounded-xs bg-turn-bg px-1 text-turn-fg">[Tu nombre]</span></p>
            )}
            {firma.correo !== null && <p className="break-all">{firma.correo}</p>}
          </div>
        </HojaPapel>
      </div>

      {revisada ? (
        // La nota de agente de esta pantalla: el Revisor dice qué revisó. El texto es el del sello de siempre.
        <NotaAgente agente="revisor">
          <span className="font-bold">Revisada:</span> tono respetuoso · datos iguales a tu {doc} · ley verificada
        </NotaAgente>
      ) : (
        // Editada o carta estándar: no la revisó el Revisor, así que no habla él.
        <p className="flex items-start gap-2 text-[15px] font-semibold text-done-fg">
          <ShieldCheck aria-hidden className="mt-0.5 size-[18px] flex-none" strokeWidth={2} />
          <span>
            {carta.editadaPorLaPersona ? (
              <><span className="font-bold">Editada por ti</span> · datos iguales a tu {doc} · ley verificada</>
            ) : (
              <><span className="font-bold">Carta estándar</span> · datos iguales a tu {doc} · ley verificada</>
            )}
          </span>
        </p>
      )}
    </section>
  );
}
