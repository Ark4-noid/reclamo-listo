import Link from 'next/link';
import { BellRing, ChevronRight } from 'lucide-react';
import { FormularioRelato } from '@/components/FormularioRelato';
import { EntradaUnica } from '@/components/entrada/EntradaUnica';
import { Landing } from '@/components/landing/Landing';
import type { ConfigEntrada } from '@/components/entrada/motorEntrada';
import type { Pais } from '@/contracts';
import {
  cobrosActivos, enMantenimiento, entradaUnicaActiva, obtenerEnv, plazosActivos, suscripcionesActivas, vuelosActivos,
} from '@/lib/env';
import { PAISES_ACTIVOS } from '@/lib/paises';

// Las banderas se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

function paisesHabilitados(): Pais[] {
  try {
    return obtenerEnv().PAISES_HABILITADOS;
  } catch {
    return ['MX'];
  }
}

function configEntrada(): ConfigEntrada {
  return {
    suscripciones: suscripcionesActivas(),
    plazos: plazosActivos(),
    vuelos: vuelosActivos(),
    cobros: cobrosActivos(),
    paisesHabilitados: paisesHabilitados(),
  };
}

// El nombre y el aviso legal corto ya los trae el marco común (MarcoSitio): aquí no se repiten.
export default function Inicio() {
  if (enMantenimiento()) {
    return (
      <main className="mx-auto flex w-full max-w-[640px] flex-col justify-center gap-3 px-4 py-16">
        <h1 className="text-2xl font-bold leading-tight">Estamos en mantenimiento. Vuelve en un rato.</h1>
      </main>
    );
  }

  // Bandera ENTRADA_UNICA (docs/spec/v2/01-flujo.md §5). Apagada, el formulario de siempre.
  // El héroe ES la entrada; debajo, la landing (direccion.md §5), que se esconde al subir una foto.
  if (entradaUnicaActiva()) {
    const config = configEntrada();
    return (
      <main className="mx-auto w-full max-w-[1120px] overflow-x-clip px-4 pt-6 pb-10 md:px-6 lg:px-8 lg:pt-10">
        <EntradaUnica config={config}>
          <Landing config={config} />
        </EntradaUnica>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-7 px-4 pb-10 pt-6">
      <header className="flex flex-col gap-2">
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
    </main>
  );
}
