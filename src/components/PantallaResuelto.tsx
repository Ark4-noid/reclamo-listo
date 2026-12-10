import Link from 'next/link';
import type { Caso } from '@/contracts';
import { urlPdf } from './clienteApi';

type Props = { caso: Caso };

export function PantallaResuelto({ caso }: Props) {
  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold leading-tight">¡Qué bueno! Reclamo resuelto.</h1>
        <p className="text-lg text-tinta-suave">Guardamos tu carta 14 días por si la necesitas.</p>
      </div>
      <a href={urlPdf(caso.id)} target="_blank" rel="noopener noreferrer" className="boton-secundario min-h-13 text-lg">Descargar PDF</a>
      <Link href="/" className="boton">Hacer otro reclamo</Link>
    </div>
  );
}
