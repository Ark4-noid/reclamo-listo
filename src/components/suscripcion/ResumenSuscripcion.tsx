import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import type { DatosSuscripcion } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { TituloBloque } from '../TituloBloque';
import { origenDeLaFecha } from './textosSuscripcion';

type Props = { datos: DatosSuscripcion };

export function ResumenSuscripcion({ datos }: Props) {
  const origen = origenDeLaFecha(datos);
  const filas: [string, string][] = [['Servicio', datos.servicio]];
  if (datos.plan) filas.push(['Plan', datos.plan]);
  if (datos.monto !== null) filas.push(['Cobro', montoConMoneda(datos.monto, 'MXN')]);
  filas.push(['Día del cobro', fechaLarga(datos.fechaCobro)]);

  return (
    <section className="bloque flex flex-col gap-3" aria-labelledby="titulo-entendimos">
      <TituloBloque id="titulo-entendimos" icono={ClipboardList}>Lo que entendimos</TituloBloque>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="contents">
            <dt className="text-tinta-suave">{etiqueta}</dt>
            <dd className="min-w-0 break-words font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>
      {origen && <p className="text-tinta-suave">{origen}</p>}
      <Link href="/suscripcion" className="enlace self-start">¿Algo está mal? Empieza de nuevo</Link>
    </section>
  );
}
