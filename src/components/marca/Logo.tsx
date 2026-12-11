import { Simbolo, type GlifoSimbolo } from './Simbolo';

// Logo horizontal: símbolo + wordmark. El wordmark es texto (se lee y se selecciona):
// «reclamo» en tinta y «listo» en petróleo, Bricolage Grotesque 800, interletra −0,02 em.

type Props = {
  glifo?: GlifoSimbolo;
  className?: string;
};

export function Logo({ glifo = 'visto', className }: Props) {
  return (
    <span className={['inline-flex min-w-24 items-center gap-2', className].filter(Boolean).join(' ')}>
      <Simbolo glifo={glifo} alto={32} />
      <span className="whitespace-nowrap font-display text-xl leading-none font-extrabold tracking-[-0.02em] text-text">
        reclamo <span className="text-primary">listo</span>
      </span>
    </span>
  );
}
