import type { Metadata } from 'next';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { MarcoSitio } from '@/components/marco/MarcoSitio';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { misEnlacesActivos } from '@/lib/env';

export const metadata: Metadata = { title: 'No encontramos esta página · Reclamo Listo' };

// 404 de todo el sitio (QA del 12-12, N2): antes salía la página de Next, en inglés y sin navegación.
// Va fuera del grupo (sitio), así que pone ella misma el marco con la navegación y el pie.
export default function PaginaNoEncontrada() {
  return (
    <MarcoSitio recuperarPorCorreo={misEnlacesActivos()}>
      <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-10">
        <Tarjeta className="flex flex-col gap-3">
          {/* «No está»: sin cursiva (regla de E.7). */}
          <TituloPantalla>No encontramos esta página</TituloPantalla>
          <p>La dirección no existe o cambió. Tus casos siguen guardados en este dispositivo.</p>
          <div className="flex flex-wrap gap-3">
            <EnlaceBoton href="/">Ir al inicio</EnlaceBoton>
            <EnlaceBoton href="/mis-casos" variante="secundario">Ver mis casos</EnlaceBoton>
          </div>
        </Tarjeta>
      </main>
    </MarcoSitio>
  );
}
