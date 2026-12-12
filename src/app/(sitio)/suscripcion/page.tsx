import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { FormularioSuscripcion } from '@/components/suscripcion/FormularioSuscripcion';
import { enMantenimiento, suscripcionesActivas } from '@/lib/env';

// SUSCRIPCIONES y MAINTENANCE se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

const PRINCIPAL = 'mx-auto w-full max-w-[1120px] px-4 pt-5 pb-12 md:px-6 lg:px-8 lg:pt-10 lg:pb-16';

export default function RegistrarSuscripcion() {
  if (!suscripcionesActivas()) notFound();

  if (enMantenimiento()) {
    return (
      <main className={PRINCIPAL}>
        <TituloPantalla>Estamos en mantenimiento. Vuelve en un rato.</TituloPantalla>
      </main>
    );
  }

  return (
    <main className={`${PRINCIPAL} grid items-start gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10`}>
      <header className="grid gap-3 lg:sticky lg:top-6">
        <Link href="/" className="rl-enlace justify-self-start gap-1.5"><ArrowLeft aria-hidden className="size-5 shrink-0" /> Reclamos</Link>
        <TituloPantalla destacada="antes" bajada="Sube el correo de bienvenida. Un día antes del cobro te avisamos, con la cancelación lista.">
          ¿Prueba gratis? Te avisamos antes de que te cobren.
        </TituloPantalla>
      </header>

      <FormularioSuscripcion />
    </main>
  );
}
