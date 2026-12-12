import { Download } from 'lucide-react';
import type { Caso } from '@/contracts';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from './caso/TituloPantalla';
import { urlPdf } from './clienteApi';
import { CabezaEstado } from './flujos/CabezaEstado';
import { nombreArchivoPdf } from '@/lib/nombrePdf';

type Props = { caso: Caso };

/** Resuelto: tarjeta centrada de 560 px con el Revisor, el título y las dos salidas. */
export function PantallaResuelto({ caso }: Props) {
  return (
    <Tarjeta className="mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4">
      {/* El Revisor cierra el caso: es quien cuidó la carta. */}
      <CabezaEstado agente="revisor"><ChipEstado estado="resuelto" /></CabezaEstado>
      <TituloPantalla destacada="resuelto" bajada="Guardamos tu carta 14 días por si la necesitas.">¡Qué bueno! Reclamo resuelto.</TituloPantalla>
      <a href={urlPdf(caso.id)} download={nombreArchivoPdf(caso.hechos?.tienda)} className={clasesBoton({ variante: 'secundario', bloque: true })}>
        <Download aria-hidden />
        Descargar PDF
      </a>
      <EnlaceBoton href="/" bloque>Hacer otro reclamo</EnlaceBoton>
    </Tarjeta>
  );
}
