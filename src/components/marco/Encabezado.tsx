'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, Plus } from 'lucide-react';
import { Logo } from '@/components/marca/Logo';
import { Simbolo } from '@/components/marca/Simbolo';
import { Accesos } from './Accesos';
import { DESTINOS, paginaActual, volverDe } from './destinos';

type Props = {
  /** «Envíame mis enlaces» está encendido: el pie de la barra lateral enlaza a ese formulario. */
  recuperarPorCorreo?: boolean;
};

const INICIO = 'Reclamo Listo, inicio';

// Riel de 76 px (1024 a 1279): ícono con la etiqueta debajo. Barra de 260 px (desde 1280): en fila.
const ENLACE =
  'flex min-h-11 flex-col items-center justify-center gap-1 rounded-[14px] border border-transparent py-2 text-center text-[13px] leading-none whitespace-nowrap font-semibold text-muted no-underline hover:bg-surface-2 hover:text-text aria-[current=page]:border-line aria-[current=page]:bg-surface aria-[current=page]:font-extrabold aria-[current=page]:text-text xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:py-0 xl:text-base';

const ENLACE_PIE = 'inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4';

/**
 * El único <header> del marco. En celular es la fila de arriba: el logo y los accesos («Guía» y «Abrir la app»),
 * o «volver» en una subpantalla.
 * Desde 1024 px es la barra lateral (ficha 9): logo, Inicio · Mis casos · Equipo, «Nuevo reclamo» como
 * botón secundario y, donde la maqueta ponía al usuario, dónde se guardan los casos.
 */
export function Encabezado({ recuperarPorCorreo }: Props) {
  const ruta = usePathname() ?? '/';
  // En «Cancela a tiempo» el símbolo lleva la campana; el encabezado no cambia de color.
  const glifo = ruta.startsWith('/suscripcion') ? 'campana' : 'visto';
  const volver = volverDe(ruta);

  return (
    <header className="border-b border-line bg-bg lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:w-[76px] lg:overflow-y-auto lg:border-r lg:border-b-0 xl:w-[260px]">
      <div className="flex flex-wrap items-center gap-x-2 px-4 py-1.5 md:px-6 lg:hidden">
        {volver ? (
          <>
            <Link
              href={volver.href}
              aria-label={`Volver a ${volver.etiqueta}`}
              className="-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full pr-3.5 pl-1.5 font-bold text-text no-underline hover:bg-surface-2"
            >
              <ChevronLeft aria-hidden className="size-6" />
              {volver.etiqueta}
            </Link>
            <Link href="/" aria-label={INICIO} className="-mr-2 ml-auto grid size-11 place-items-center rounded-full">
              <Simbolo glifo={glifo} alto={28} />
            </Link>
          </>
        ) : (
          <>
            <Link href="/" aria-label={INICIO} className="inline-flex min-h-11 shrink-0 items-center no-underline">
              <Logo glifo={glifo} />
            </Link>
            <Accesos className="ml-auto" />
          </>
        )}
      </div>

      <div className="hidden min-h-full flex-col gap-5 px-1 py-5 lg:flex xl:px-4">
        <Link
          href="/"
          aria-label={INICIO}
          className="inline-flex min-h-11 items-center justify-center rounded-[14px] no-underline xl:justify-start xl:px-3"
        >
          <Simbolo glifo={glifo} alto={28} className="xl:hidden" />
          <Logo glifo={glifo} className="max-xl:hidden" />
        </Link>

        <nav aria-label="Principal">
          <ul className="grid gap-1">
            {DESTINOS.map(({ href, etiqueta, Icono }) => (
              <li key={href}>
                <Link href={href} aria-current={paginaActual(ruta, href)} className={ENLACE}>
                  <Icono aria-hidden className="size-[22px] shrink-0" />
                  {etiqueta}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* En Inicio no aparece: la entrada ya está en pantalla. */}
        {ruta !== '/' && (
          <Link
            href="/"
            className="rl-btn rl-btn--secondary rl-btn--sm max-xl:mx-auto max-xl:size-11 max-xl:p-0 xl:min-h-[46px]"
          >
            <Plus aria-hidden />
            <span className="max-xl:sr-only">Nuevo reclamo</span>
          </Link>
        )}

        <div className="mt-auto hidden px-3 text-sm text-muted xl:block">
          <p className="pb-1">Tus casos se guardan en este navegador.</p>
          {recuperarPorCorreo && (
            <p>
              <Link href="/mis-casos#mis-enlaces" className={ENLACE_PIE}>
                Recuperar por correo
              </Link>
            </p>
          )}
          <p>
            <Link href="/privacidad" aria-current={paginaActual(ruta, '/privacidad')} className={ENLACE_PIE}>
              Privacidad
            </Link>
          </p>
        </div>
      </div>
    </header>
  );
}
