import type { ButtonHTMLAttributes } from 'react';
import { clasesBoton, type OpcionesBoton } from './clasesBoton';

type Props = OpcionesBoton & ButtonHTMLAttributes<HTMLButtonElement>;

/** Botón de marca. Uno solo primario por pantalla; los de solo ícono llevan aria-label. */
export function Boton({ variante, bloque, pequeno, className, type = 'button', ...resto }: Props) {
  return <button type={type} className={clasesBoton({ variante, bloque, pequeno, className })} {...resto} />;
}
