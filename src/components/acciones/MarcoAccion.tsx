import type { ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';
import { Logo } from '@/components/marca/Logo';
import { AVISO_LEGAL_CORTO, NOTA_DEMOSTRACION } from '@/components/marco/Pie';

type Props = {
  children: ReactNode;
  glifo?: 'visto' | 'campana';
};

/**
 * Marco de la página de confirmación: el encabezado común SIN navegación (05 §4) y el pie con la nota del buzón
 * de prueba. Ningún enlace externo: la página lleva el token en su dirección.
 */
export function MarcoAccion({ children, glifo = 'visto' }: Props) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="border-b border-line bg-bg">
        <div className="mx-auto flex w-full max-w-[1120px] items-center px-4 py-2.5 md:px-6 lg:px-8 lg:py-3">
          <span className="inline-flex min-h-11 items-center">
            <Logo glifo={glifo} />
          </span>
        </div>
      </header>
      <main id="contenido" className="flex flex-1 items-start justify-center px-4 py-6 md:px-6 md:py-10 lg:py-14">
        {children}
      </main>
      <footer className="border-t border-line text-[15px] text-muted">
        <div className="mx-auto grid w-full max-w-[1120px] gap-2 px-4 py-4 md:px-6 lg:px-8">
          <p className="flex items-start gap-2">
            <FlaskConical aria-hidden className="mt-[3px] size-4 shrink-0" />
            {NOTA_DEMOSTRACION}
          </p>
          <p>{AVISO_LEGAL_CORTO}</p>
        </div>
      </footer>
    </div>
  );
}
