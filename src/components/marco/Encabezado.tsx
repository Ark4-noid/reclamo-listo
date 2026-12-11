'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { List, Plus } from 'lucide-react';
import { Logo } from '@/components/marca/Logo';

type Props = {
  /** Casos guardados en este navegador. Lo llena «Mis casos» (C5); sin dato no se muestra contador. */
  casos?: number;
};

const ENLACE =
  'inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-[15px] font-bold text-text no-underline hover:bg-surface-2';

/** Encabezado común: logo a la izquierda; Nuevo · Mis casos · Cómo funciona a la derecha. */
export function Encabezado({ casos }: Props) {
  const ruta = usePathname() ?? '/';
  // En «Cancela a tiempo» el símbolo lleva la campana; el encabezado no cambia de color.
  const glifo = ruta.startsWith('/suscripcion') ? 'campana' : 'visto';
  const actual = (href: string) => (ruta === href ? 'page' : undefined);
  const conContador = typeof casos === 'number' && casos > 0;

  return (
    <header className="border-b border-line bg-bg">
      <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 md:px-6 lg:px-8 lg:py-3">
        <Link href="/" aria-label="Reclamo Listo, inicio" className="inline-flex min-h-11 items-center no-underline">
          <Logo glifo={glifo} />
        </Link>
        <nav aria-label="Principal" className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
          <Link href="/" aria-current={actual('/')} className={`${ENLACE} max-lg:hidden`}>
            <Plus aria-hidden className="size-[18px]" />
            Nuevo
          </Link>
          <Link
            href="/mis-casos"
            aria-current={actual('/mis-casos')}
            className={`${ENLACE} border-[1.5px] border-control bg-surface`}
            data-contador={conContador ? casos : undefined}
          >
            <List aria-hidden className="size-[18px]" />
            Mis casos
            {conContador && (
              <>
                <span className="sr-only"> · </span>
                <span className="inline-grid h-[22px] min-w-[22px] place-items-center rounded-full bg-accent px-1.5 text-[13px] leading-none font-bold text-on-accent">
                  {casos}
                </span>
              </>
            )}
          </Link>
          <Link href="/como-funciona" aria-current={actual('/como-funciona')} className={`${ENLACE} max-lg:hidden`}>
            Cómo funciona
          </Link>
        </nav>
      </div>
    </header>
  );
}
