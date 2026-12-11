import { FileText } from 'lucide-react';
import { parrafosCarta, type Carta, type Pais, type Persona } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { TituloBloque } from './TituloBloque';
import { comprobante } from './textos';

type Props = { carta: Carta; persona: Persona; pais: Pais };

export function HojaCarta({ carta, persona, pais }: Props) {
  const doc = comprobante(pais);
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-carta">
      <div className="px-1"><TituloBloque id="titulo-carta" icono={FileText}>Tu carta</TituloBloque></div>

      <article data-theme="light" className="rounded-sm border-t-4 border-acento bg-paper px-5 py-6 font-carta text-lg leading-relaxed shadow-[0_1px_2px_rgb(20_33_31/0.08),0_8px_24px_rgb(20_33_31/0.10)]">
        <p className="text-right">{fechaLarga(carta.fecha)}</p>
        <p className="mt-4 font-bold">{carta.destinatario}</p>
        <p className="mt-1"><span className="font-bold">Asunto:</span> {carta.asunto}</p>
        <div className="mt-5 flex flex-col gap-4">
          {parrafosCarta(carta).map((parrafo, i) => <p key={i} className="break-words">{parrafo}</p>)}
        </div>
        <p className="mt-8 font-bold">{persona.nombre}</p>
        <p className="break-all">{persona.correo}</p>
      </article>

      <p className="rounded-xl border border-acento bg-acento-suave p-3">
        {carta.origen === 'redactor' ? (
          <>
            <span aria-hidden>✅ </span>
            <span className="font-semibold text-acento-fuerte">Revisada:</span> tono respetuoso · datos iguales a tu {doc} · ley verificada
          </>
        ) : (
          <>
            <span aria-hidden>📄 </span>
            <span className="font-semibold text-acento-fuerte">Carta estándar</span> · datos iguales a tu {doc} · ley verificada
          </>
        )}
      </p>
    </section>
  );
}
