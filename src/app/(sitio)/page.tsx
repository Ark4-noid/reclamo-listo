import Link from 'next/link';
import { BellRing, ChevronRight } from 'lucide-react';
import { FormularioRelato } from '@/components/FormularioRelato';
import { enMantenimiento, suscripcionesActivas } from '@/lib/env';
import { PAISES_ACTIVOS } from '@/lib/paises';

// MAINTENANCE y SUSCRIPCIONES se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

export default function Inicio() {
  if (enMantenimiento()) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center gap-3 px-4 py-8">
        <p className="text-lg font-bold text-acento-fuerte">Reclamo Listo</p>
        <h1 className="text-2xl font-bold leading-tight">Estamos en mantenimiento. Vuelve en un rato.</h1>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-7 px-4 pb-10 pt-6">
      <header className="flex flex-col gap-2">
        <p className="text-lg font-bold text-acento-fuerte">Reclamo Listo</p>
        <h1 className="text-3xl font-bold leading-tight">¿Compraste algo y salió malo?</h1>
        <p className="text-lg text-tinta-suave">
          Cuéntanos qué pasó. Nosotros hacemos el reclamo: lo escribimos, lo enviamos y te recordamos darle seguimiento.
        </p>
      </header>

      <FormularioRelato paises={PAISES_ACTIVOS} />

      {suscripcionesActivas() && (
        <Link href="/suscripcion" className="flex min-h-16 items-center gap-3 rounded-2xl border border-borde bg-papel p-4">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-acento-suave text-acento-fuerte">
            <BellRing className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">¿Prueba gratis?</span>
            <span className="block text-tinta-suave">Te avisamos antes de que te cobren.</span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 text-tinta-suave" />
        </Link>
      )}

      <footer className="border-t border-borde pt-4 text-[15px] text-tinta-suave">
        Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.
      </footer>
    </main>
  );
}
