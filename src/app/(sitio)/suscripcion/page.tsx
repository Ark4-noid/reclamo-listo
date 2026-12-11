import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { FormularioSuscripcion } from '@/components/suscripcion/FormularioSuscripcion';
import { enMantenimiento, suscripcionesActivas } from '@/lib/env';

// SUSCRIPCIONES y MAINTENANCE se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

export default function RegistrarSuscripcion() {
  if (!suscripcionesActivas()) notFound();

  if (enMantenimiento()) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center gap-3 px-4 py-8">
        <p className="text-lg font-bold text-acento-fuerte">Reclamo Listo</p>
        <h1 className="text-2xl font-bold leading-tight">Estamos en mantenimiento. Vuelve en un rato.</h1>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-7 px-4 pb-10 pt-4">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-lg font-bold text-acento-fuerte">Reclamo Listo</p>
          <Link href="/" className="enlace gap-1.5"><ArrowLeft aria-hidden className="size-5 shrink-0" /> Reclamos</Link>
        </div>
        <h1 className="text-3xl font-bold leading-tight">¿Prueba gratis? Te avisamos antes de que te cobren.</h1>
        <p className="text-lg text-tinta-suave">Sube el correo de bienvenida. Un día antes del cobro te avisamos, con la cancelación lista.</p>
      </header>

      <FormularioSuscripcion />
    </main>
  );
}
