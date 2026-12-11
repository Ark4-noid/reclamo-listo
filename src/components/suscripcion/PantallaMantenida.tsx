import Link from 'next/link';
import { BellRing, ReceiptText } from 'lucide-react';
import type { Suscripcion } from '@/contracts';
import { fechaSinAnio, monto } from '@/lib/fechas';
import { notaAvisoSinCancelar } from './textosSuscripcion';

type Props = { suscripcion: Suscripcion };

export function PantallaMantenida({ suscripcion }: Props) {
  const { datos, aviso } = suscripcion;
  if (!datos) return null;
  const importe = datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '';
  const sinCancelar = notaAvisoSinCancelar(aviso);

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold leading-tight">Hecho. Mantienes {datos.servicio}.</h1>
        <p className="text-lg text-tinta-suave">{datos.servicio} te cobra{importe} el {fechaSinAnio(datos.fechaCobro)}.</p>
      </div>
      {sinCancelar && <p role="status" className="aviso-ambar">{sinCancelar}</p>}
      <Link href="/" className="enlace self-start gap-2">
        <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron algo que no era? Haz un reclamo
      </Link>
      <Link href="/suscripcion" className="boton-secundario">
        <BellRing aria-hidden className="size-5" /> Registrar otra
      </Link>
    </div>
  );
}
