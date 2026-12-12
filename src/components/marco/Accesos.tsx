'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { paginaActual } from './destinos';

type Props = { className?: string };

const ENLACE =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-2.5 text-[0.9375rem] font-semibold whitespace-nowrap text-muted no-underline hover:bg-surface-2 hover:text-text aria-[current=page]:font-extrabold aria-[current=page]:text-text';

/**
 * Accesos del encabezado, a la derecha: «Guía» y «Mis casos», discretos, y el botón «Abrir la app».
 * No hay cuentas: el botón no pide nada, solo lleva a `/app`, y ahí no aparece.
 * En celular «Mis casos» ya está en la barra de pestañas, así que aquí se muestra desde 640 px.
 */
export function Accesos({ className }: Props) {
  const ruta = usePathname() ?? '/';
  return (
    <nav aria-label="Accesos" className={['flex min-w-0 flex-wrap items-center justify-end gap-0.5 sm:gap-2', className].filter(Boolean).join(' ')}>
      <Link href="/guia" aria-current={paginaActual(ruta, '/guia')} className={ENLACE}>
        Guía
      </Link>
      <Link href="/mis-casos" aria-current={paginaActual(ruta, '/mis-casos')} className={`${ENLACE} max-sm:hidden`}>
        Mis casos
      </Link>
      {ruta !== '/app' && (
        <Link href="/app" className="rl-btn rl-btn--primary rl-btn--sm ml-1 whitespace-nowrap">
          Abrir la app
        </Link>
      )}
    </nav>
  );
}
