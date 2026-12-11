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
      className={['rl-paper px-6 py-[26px] font-serif text-[17px] leading-[28px] lg:px-14 lg:py-12 lg:text-[18px] lg:leading-[30px]', className]
        .filter(Boolean)
        .join(' ')}
      {...resto}
    />
  );
}
