import Link from 'next/link';
import { FlaskConical } from 'lucide-react';

export const NOTA_DEMOSTRACION = 'Versión de demostración: los correos van a un buzón de prueba, no a las empresas.';
export const AVISO_LEGAL_CORTO = 'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.';

/** Pie común: Cómo funciona, Privacidad, la nota del buzón de prueba y el aviso legal. */
export function Pie() {
  return (
    <footer className="border-t border-line text-[15px] text-muted">
      <div className="mx-auto grid w-full max-w-[1120px] gap-2 px-4 py-4 md:px-6 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-x-8 lg:gap-y-1.5 lg:px-8 lg:py-[18px]">
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-[18px] lg:row-span-2">
          <Link href="/como-funciona" className="inline-flex min-h-11 items-center font-bold text-primary">
            Cómo funciona
          </Link>
          <Link href="/privacidad" className="inline-flex min-h-11 items-center font-bold text-primary">
            Privacidad
          </Link>
        </nav>
        <p className="flex items-start gap-2">
          <FlaskConical aria-hidden className="mt-[3px] size-4 shrink-0" />
          {NOTA_DEMOSTRACION}
        </p>
        <p>{AVISO_LEGAL_CORTO}</p>
      </div>
    </footer>
  );
}
