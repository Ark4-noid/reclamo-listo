import Link from 'next/link';
import { BellRing, ChevronRight } from 'lucide-react';
import { FormularioRelato } from '@/components/FormularioRelato';
import { Landing } from '@/components/landing/Landing';
import { enMantenimiento, entradaUnicaActiva, suscripcionesActivas } from '@/lib/env';
import { PAISES_ACTIVOS } from '@/lib/paises';
import { EntradaUnica } from './EntradaUnica';
import { SaludoApp } from './SaludoApp';
import { configEntradaServidor } from './configEntradaServidor';

type Props = {
  /** `landing`: la entrada es el héroe y debajo va la landing (`/`). `app`: saludo, entrada y «Mis casos» (`/app`). */
  variante: 'landing' | 'app';
};

/**
 * La puerta de la app, con las mismas banderas en `/` y en `/app`: modo mantenimiento, entrada única o el
 * formulario de siempre. El nombre y el aviso legal corto ya los trae el marco común (MarcoSitio).
 */
export function PuertaEntrada({ variante }: Props) {
  const esApp = variante === 'app';

  if (enMantenimiento()) {
    return (
      <main className="mx-auto flex w-full max-w-[640px] flex-col justify-center gap-3 px-4 py-16">
        <h1 className="text-2xl font-bold leading-tight">Estamos en mantenimiento. Vuelve en un rato.</h1>
      </main>
    );
  }

  // Bandera ENTRADA_UNICA (docs/spec/v2/01-flujo.md §5). Apagada, el formulario de siempre.
  // En `/` el héroe ES la entrada; debajo, la landing (direccion.md §5), que se esconde al subir una foto.
  if (entradaUnicaActiva()) {
    const config = configEntradaServidor();
    return (
      <main className="mx-auto w-full max-w-[1120px] overflow-x-clip px-4 pt-6 pb-10 md:px-6 lg:px-8 lg:pt-10">
        {esApp && <SaludoApp />}
        {esApp ? <EntradaUnica config={config} /> : (
          <EntradaUnica config={config}>
            <Landing config={config} />
          </EntradaUnica>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-7 px-4 pb-10 pt-6">
      {esApp && <SaludoApp />}
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold leading-tight">¿Compraste algo y salió malo?</h1>
        <p className="text-lg text-muted">
          Cuéntanos qué pasó. Nosotros hacemos el reclamo: lo escribimos, lo enviamos y te recordamos darle seguimiento.
        </p>
      </header>

      <FormularioRelato paises={PAISES_ACTIVOS} />

      {suscripcionesActivas() && (
        <Link href="/suscripcion" className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <BellRing className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">¿Prueba gratis?</span>
            <span className="block text-muted">Te avisamos antes de que te cobren.</span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
        </Link>
      )}
    </main>
  );
}
