import Link from 'next/link';
import type { DatosSuscripcion } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { Kicker } from '../caso/Kicker';
import { Tarjeta } from '../ui/Tarjeta';
import { origenDeLaFecha } from './textosSuscripcion';

type Props = { datos: DatosSuscripcion };

/** «Lo que entendimos»: servicio, plan, cobro y día en filas punteadas, con el origen de la fecha. */
export function ResumenSuscripcion({ datos }: Props) {
  const origen = origenDeLaFecha(datos);
  const filas: [string, string][] = [['Servicio', datos.servicio]];
  if (datos.plan) filas.push(['Plan', datos.plan]);
  if (datos.monto !== null) filas.push(['Cobro', montoConMoneda(datos.monto, 'MXN')]);
  filas.push(['Día del cobro', fechaLarga(datos.fechaCobro)]);

  return (
    <Tarjeta como="section" className="grid gap-3" aria-labelledby="titulo-entendimos">
      <Kicker id="titulo-entendimos">Lo que entendimos</Kicker>
      <dl className="grid">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex min-w-0 items-baseline justify-between gap-4 border-line py-2 [&+&]:border-t [&+&]:border-dashed">
            <dt className="shrink-0 text-[15px] text-muted">{etiqueta}</dt>
            <dd className="min-w-0 text-right font-bold break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      {origen && <p className="text-[15px] text-muted">{origen}</p>}
      <Link href="/suscripcion" className="rl-enlace justify-self-start">¿Algo está mal? Empieza de nuevo</Link>
    </Tarjeta>
  );
}
