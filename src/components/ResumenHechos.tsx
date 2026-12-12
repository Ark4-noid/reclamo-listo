import Link from 'next/link';
import type { Hechos } from '@/contracts';
import { fechaLarga, monto } from '@/lib/fechas';

type Props = { hechos: Hechos };

/** Contenido de «Lo que entendimos» para el caso `defecto`. El título lo pone la pantalla. */
export function ResumenHechos({ hechos }: Props) {
  const filas: [string, string][] = [
    ['Tienda', hechos.tienda],
    ['Producto', hechos.producto],
    ['Fecha de compra', fechaLarga(hechos.fechaCompra)],
    ...(hechos.precio !== null ? [['Monto', monto(hechos.precio, hechos.moneda)] as [string, string]] : []),
  ];

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-[14px] text-muted">{etiqueta}</dt>
            <dd className="break-words font-bold">{valor}</dd>
          </div>
        ))}
        <div className="col-span-2 min-w-0">
          <dt className="text-[14px] text-muted">Problema</dt>
          <dd className="break-words">{hechos.problemaDetalle}</dd>
        </div>
      </dl>
      <Link href="/" className="rl-enlace min-h-12 self-start text-[15px] font-normal">¿Algo está mal? Empieza de nuevo</Link>
    </>
  );
}
