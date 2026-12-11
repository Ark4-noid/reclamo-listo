import type { HTMLAttributes } from 'react';

type Props = HTMLAttributes<HTMLElement>;

/**
 * La hoja de la carta (.rl-paper): blanca en los dos modos. data-theme="light" fuerza los tokens
 * claros dentro, así el texto de la carta se lee igual con el sistema en oscuro.
 */
export function HojaPapel({ className, ...resto }: Props) {
  return (
    <article
      data-theme="light"
      className={['rl-paper px-[22px] py-[26px] font-serif text-base leading-relaxed lg:px-[52px] lg:py-[44px] lg:text-[17px]', className]
        .filter(Boolean)
        .join(' ')}
      {...resto}
    />
  );
}
