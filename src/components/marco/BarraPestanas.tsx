'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DESTINOS, paginaActual } from './destinos';

/**
 * Barra de pestañas del celular (ficha 8): Inicio, Mis casos y Equipo, fija abajo hasta 1023 px.
 * Desde 1024 px la reemplaza la barra lateral. Cuando la pantalla trae su propia barra fija de acción
 * (aprobar, deshacer), se esconde: la regla está en globals.css, sección «Bloque C».
 * Las medidas van en rem para que crezca con el texto ampliado.
 */
export function BarraPestanas() {
  const ruta = usePathname() ?? '/';
  return (
    <nav
      aria-label="Principal"
      className="rl-pestanas fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-[560px] grid-cols-3">
        {DESTINOS.map(({ href, etiqueta, Icono }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={paginaActual(ruta, href)}
              className="group flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.8125rem] leading-tight font-semibold text-muted no-underline focus-visible:-outline-offset-4 aria-[current=page]:font-extrabold aria-[current=page]:text-text"
            >
              <span className="grid h-7 w-14 place-items-center rounded-full group-hover:bg-surface-2 group-aria-[current=page]:bg-surface-2">
                <Icono aria-hidden className="size-[22px]" />
              </span>
              {etiqueta}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
