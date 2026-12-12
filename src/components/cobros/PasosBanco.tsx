import { textoCarta, type Carta } from '@/contracts';
import { BotonCopiar } from '@/components/BotonCopiar';

type Props = { carta: Carta; pasos: readonly string[] };

/** Vía del banco (§2): la solicitud la presenta la persona. Dejamos el texto y los pasos listos; no la presentamos. */
export function PasosBanco({ carta, pasos }: Props) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4" aria-labelledby="titulo-pasos-banco">
      <h2 id="titulo-pasos-banco" className="text-xl">Esto lo presentas tú en tu banco</h2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px]">
        {pasos.map(p => <li key={p}>{p}</li>)}
      </ol>
      <BotonCopiar texto={`${carta.asunto}\n\n${textoCarta(carta)}`} etiqueta="Copiar el texto de la solicitud" className="rl-btn rl-btn--secondary rl-btn--sm self-start" />
    </section>
  );
}
