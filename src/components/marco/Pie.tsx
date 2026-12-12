import Link from 'next/link';

export const NOTA_DEMOSTRACION = 'Versión de demostración: los correos van a un buzón de prueba, no a las empresas.';
export const AVISO_LEGAL_CORTO = 'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.';

const ENLACE = 'inline-flex min-h-11 min-w-11 items-center font-bold text-text underline underline-offset-4';

type Props = {
  /** En la landing no hay barra de pestañas: «Mis casos» va aquí para que en celular no se pierda. */
  conMisCasos?: boolean;
};

/** Pie común: Guía, Cómo funciona, Privacidad, la nota del buzón de prueba y el aviso legal. */
export function Pie({ conMisCasos = false }: Props) {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div className="mx-auto grid w-full max-w-[1120px] gap-1 px-4 py-3 md:px-6 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-x-8 lg:px-8 lg:py-4">
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-5 lg:row-span-2">
          <Link href="/guia" className={ENLACE}>
            Guía
          </Link>
          <Link href="/como-funciona" className={ENLACE}>
            Cómo funciona
          </Link>
          <Link href="/privacidad" className={ENLACE}>
            Privacidad
          </Link>
          {conMisCasos && (
            <Link href="/mis-casos" className={`${ENLACE} sm:hidden`}>
              Mis casos
            </Link>
          )}
        </nav>
        <p>{NOTA_DEMOSTRACION}</p>
        <p>{AVISO_LEGAL_CORTO}</p>
      </div>
    </footer>
  );
}
