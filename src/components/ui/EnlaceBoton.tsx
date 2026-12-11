import Link from 'next/link';
import type { ComponentProps } from 'react';
import { clasesBoton, type OpcionesBoton } from './clasesBoton';

type Props = OpcionesBoton & ComponentProps<typeof Link>;

/** Un enlace con aspecto de botón (navega, no ejecuta una acción). */
export function EnlaceBoton({ variante, bloque, pequeno, className, ...resto }: Props) {
  return <Link className={clasesBoton({ variante, bloque, pequeno, className })} {...resto} />;
}
