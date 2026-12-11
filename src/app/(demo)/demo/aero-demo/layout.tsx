import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ROTULO_AERO_DEMO } from '@/services/vuelos/aeroDemo';

// Páginas de una aerolínea que no existe: no deben aparecer en buscadores.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AeroDemoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col gap-6 px-4 pb-10 pt-4">
      <p className="aviso-ambar font-semibold">{ROTULO_AERO_DEMO}</p>
      {children}
    </div>
  );
}
