import { Download } from 'lucide-react';
import type { Caso } from '@/contracts';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from './caso/TituloPantalla';
import { urlPdf } from './clienteApi';

type Props = { caso: Caso };

export function PantallaResuelto({ caso }: Props) {
  return (
    <Tarjeta className="mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4">
      <TituloPantalla bajada="Guardamos tu carta 14 días por si la necesitas.">¡Qué bueno! Reclamo resuelto.</TituloPantalla>
      <a href={urlPdf(caso.id)} download="reclamo.pdf" className={clasesBoton({ variante: 'secundario', bloque: true })}>
        <Download aria-hidden />
        Descargar PDF
      </a>
      <EnlaceBoton href="/" bloque>Hacer otro reclamo</EnlaceBoton>
    </Tarjeta>
  );
}
