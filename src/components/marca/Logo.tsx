import { Simbolo, type GlifoSimbolo } from './Simbolo';

// Logo horizontal (marca 2.0): símbolo + wordmark. El wordmark es texto (se lee y se selecciona):
// «reclamo» en tinta, Figtree 800, interletra −0,02 em, y «listo» en Instrument Serif cursiva,
// coral de texto (--ui-brand-text). La misma pareja de letras que los títulos de la app.

type Props = {
  glifo?: GlifoSimbolo;
  className?: string;
};

export function Logo({ glifo = 'visto', className }: Props) {
  return (
    <span className={['inline-flex min-w-24 items-center gap-2', className].filter(Boolean).join(' ')}>
      <Simbolo glifo={glifo} alto={32} />
      <span className="font-sans text-xl leading-none font-extrabold whitespace-nowrap tracking-[-0.02em] text-text">
        reclamo{' '}
        <span className="font-display text-[1.25em] font-normal tracking-normal whitespace-nowrap text-brand italic">
          listo
        </span>
      </span>
    </span>
  );
}
