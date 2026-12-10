import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import type { Hechos } from '@/contracts';
import { fechaLarga, monto } from '@/lib/fechas';
import { TituloBloque } from './TituloBloque';

type Props = { hechos: Hechos };

export function ResumenHechos({ hechos }: Props) {
  const filas: [string, string][] = [
    ['Tienda', hechos.tienda],
    ['Producto', hechos.producto],
    ['Fecha de compra', fechaLarga(hechos.fechaCompra)],
    ...(hechos.precio !== null ? [['Monto', monto(hechos.precio, hechos.moneda)] as [string, string]] : []),
    ['Problema', hechos.problemaDetalle],
  ];

  return (
    <section className="bloque flex flex-col gap-3" aria-labelledby="titulo-hechos">
      <TituloBloque id="titulo-hechos" icono={ClipboardList}>Lo que entendimos</TituloBloque>
      <dl className="flex flex-col divide-y divide-borde/70">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="py-2 first:pt-0 last:pb-0">
            <dt className="text-[15px] text-tinta-suave">{etiqueta}</dt>
            <dd className="break-words font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
      <Link href="/" className="enlace self-start">¿Algo está mal? Empieza de nuevo</Link>
    </section>
  );
}
