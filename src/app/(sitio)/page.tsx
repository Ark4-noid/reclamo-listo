import { FormularioRelato } from '@/components/FormularioRelato';
import { enMantenimiento } from '@/lib/env';
import { PAISES_ACTIVOS } from '@/lib/paises';

// MAINTENANCE se lee en cada visita, no al compilar.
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

      <footer className="border-t border-borde pt-4 text-[15px] text-tinta-suave">
        Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.
      </footer>
    </main>
  );
}
