import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '../marca/Logo';
import { Accesos } from '../marco/Accesos';
import { Pie } from '../marco/Pie';
import css from './landing.module.css';

/**
 * Marco de la landing (`/`): «Saltar al contenido», un encabezado superior con el logo y los accesos
 * («Guía», «Mis casos» y «Abrir la app»), el contenido y el pie. Sin barra lateral ni barra de pestañas:
 * esas son de la app (MarcoSitio). En celular «Mis casos» no cabe arriba y va en el pie.
 */
export function MarcoLanding({ children }: { children: ReactNode }) {
  return (
    <div className={`${css.marcoLanding} flex min-h-dvh flex-col`}>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-line bg-bg">
        <div className="mx-auto flex w-full max-w-[1120px] flex-nowrap items-center gap-x-2 px-3 py-1.5 min-[400px]:px-4 md:px-6 lg:px-8 lg:py-3">
          <Link href="/" aria-label="Reclamo Listo, inicio" className="inline-flex min-h-11 shrink-0 items-center no-underline">
            <Logo className="max-[379px]:[&>span:last-child]:text-[1.05rem]" />
          </Link>
          <Accesos className="ml-auto flex-nowrap" />
        </div>
      </header>
      <div id="contenido" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </div>
      <Pie conMisCasos />
    </div>
  );
}
