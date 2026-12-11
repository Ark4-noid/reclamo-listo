import Link from 'next/link';
import type { DatosSuscripcion } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { Tarjeta } from '../ui/Tarjeta';
import { origenDeLaFecha } from './textosSuscripcion';

type Props = { datos: DatosSuscripcion };

/** «Lo que entendimos»: servicio, plan, cobro y día, con el origen de la fecha. */
export function ResumenSuscripcion({ datos }: Props) {
  const origen = origenDeLaFecha(datos);
  const filas: [string, string][] = [['Servicio', datos.servicio]];
  if (datos.plan) filas.push(['Plan', datos.plan]);
  if (datos.monto !== null) filas.push(['Cobro', montoConMoneda(datos.monto, 'MXN')]);
  filas.push(['Día del cobro', fechaLarga(datos.fechaCobro)]);

  return (
    <Tarjeta como="section" className="grid gap-3" aria-labelledby="titulo-entendimos">
      <h2 id="titulo-entendimos" className="font-sans text-[13px] leading-tight font-bold tracking-[0.06em] text-muted uppercase">
        Lo que entendimos
      </h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-[14px] text-muted">{etiqueta}</dt>
            <dd className="font-bold break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      {origen && <p className="text-[15px] text-muted">{origen}</p>}
      <Link href="/suscripcion" className="enlace justify-self-start">¿Algo está mal? Empieza de nuevo</Link>
    </Tarjeta>
  );
}
