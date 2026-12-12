import type { Suscripcion } from '@/contracts';
import Link from 'next/link';
import { BellRing, ReceiptText } from 'lucide-react';
import { TituloPantalla } from '../caso/TituloPantalla';
import { CabezaEstado } from '../flujos/CabezaEstado';
import { ChipEstado } from '../ui/ChipEstado';
import { fechaSinAnio, monto } from '@/lib/fechas';
import { EnlaceBoton } from '../ui/EnlaceBoton';
import { Tarjeta } from '../ui/Tarjeta';
import { notaAvisoSinCancelar } from './textosSuscripcion';

type Props = { suscripcion: Suscripcion };

/** «Se mantiene»: tarjeta centrada de 560 px en escritorio. */
export function PantallaMantenida({ suscripcion }: Props) {
  const { datos, aviso } = suscripcion;
  if (!datos) return null;
  const importe = datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '';
  const sinCancelar = notaAvisoSinCancelar(aviso);

  return (
    <Tarjeta como="section" className="mx-auto grid w-full max-w-[560px] animate-aparecer gap-4" aria-labelledby="titulo-mantenida">
      <CabezaEstado agente="revisor"><ChipEstado estado="resuelto" texto="Se mantiene" /></CabezaEstado>
      <div className="flex flex-col gap-2.5">
        <div id="titulo-mantenida">
          <TituloPantalla>Hecho. <em>Mantienes</em> {datos.servicio}.</TituloPantalla>
        </div>
        <p className="text-lg text-pretty text-muted">{datos.servicio} te cobra{importe} el {fechaSinAnio(datos.fechaCobro)}.</p>
      </div>
      {sinCancelar && <p role="status" className="rl-aviso rl-aviso--turn">{sinCancelar}</p>}
      <Link href="/" className="rl-enlace justify-self-start gap-2">
        <ReceiptText aria-hidden className="size-5 shrink-0" /> ¿Te cobraron algo que no era? Haz un reclamo
      </Link>
      <EnlaceBoton href="/suscripcion" variante="secundario" bloque>
        <BellRing aria-hidden /> Registrar otra
      </EnlaceBoton>
    </Tarjeta>
  );
}
