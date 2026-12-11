import Link from 'next/link';
import { BellRing, CircleCheck, ReceiptText } from 'lucide-react';
import { fechaSinAnio, monto } from '@/lib/fechas';
import { EnlaceBoton } from '../ui/EnlaceBoton';
import { Tarjeta } from '../ui/Tarjeta';
import { notaAvisoSinCancelar } from './textosSuscripcion';
import type { SuscripcionVista } from './vistaSuscripcion';

type Props = { suscripcion: SuscripcionVista };

/** «Se mantiene»: tarjeta centrada de 560 px en escritorio. */
export function PantallaMantenida({ suscripcion }: Props) {
  const { datos, aviso } = suscripcion;
  if (!datos) return null;
  const importe = datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '';
  const sinCancelar = notaAvisoSinCancelar(aviso);

  return (
    <Tarjeta como="section" className="mx-auto grid w-full max-w-[560px] animate-aparecer gap-4" aria-labelledby="titulo-mantenida">
      <span aria-hidden className="grid size-11 place-items-center rounded-full bg-done-bg text-done-fg">
        <CircleCheck className="size-6" />
      </span>
      <div className="grid gap-2">
        <h1 id="titulo-mantenida" className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-balance lg:text-[34px] lg:leading-[1.15]">
          Hecho. Mantienes {datos.servicio}.
        </h1>
        <p className="text-lg text-muted">{datos.servicio} te cobra{importe} el {fechaSinAnio(datos.fechaCobro)}.</p>
      </div>
      {sinCancelar && <p role="status" className="aviso-ambar">{sinCancelar}</p>}
      <Link href="/" className="enlace justify-self-start gap-2">
        <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron algo que no era? Haz un reclamo
      </Link>
      <EnlaceBoton href="/suscripcion" variante="secundario" bloque>
        <BellRing aria-hidden /> Registrar otra
      </EnlaceBoton>
    </Tarjeta>
  );
}
