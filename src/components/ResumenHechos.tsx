import Link from 'next/link';
import type { Hechos } from '@/contracts';
import { fechaLarga, monto } from '@/lib/fechas';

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
      <h2 id="titulo-hechos" className="bloque-titulo">Lo que entendimos</h2>
      <dl className="flex flex-col gap-2">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta}>
            <dt className="text-[15px] text-tinta-suave">{etiqueta}</dt>
            <dd className="break-words font-medium">{valor}</dd>
          </div>
        ))}
      </dl>
      <Link href="/" className="enlace self-start">¿Algo está mal? Empieza de nuevo</Link>
    </section>
  );
}
