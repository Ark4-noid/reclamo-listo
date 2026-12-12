import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ROTULO_DEMOSTRACION } from './contenido';

// Páginas de un servicio que no existe: no deben aparecer en buscadores.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function CineDemoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col gap-6 px-4 pb-10 pt-4">
      <p className="rl-aviso rl-aviso--turn font-semibold">{ROTULO_DEMOSTRACION}</p>
      {children}
    </div>
  );
}
