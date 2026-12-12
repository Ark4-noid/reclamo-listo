'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, ImageUp, ReceiptText } from 'lucide-react';
import type { Fecha, Suscripcion } from '@/contracts';
import { TituloPantalla } from '../caso/TituloPantalla';
import { CabezaEstado } from '../flujos/CabezaEstado';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { Tarjeta } from '../ui/Tarjeta';
import { TITULO_FECHA, bajadaFecha, fechaEnRango, fechaLeida, limitesDeFecha, type CodigoFecha } from './textosSuscripcion';

type Props = {
  suscripcion: Suscripcion;
  codigo: CodigoFecha;
  /** Hora del servidor: los límites del campo no usan el reloj del teléfono. */
  ahora: string;
  /** Repite la corrida con la fecha. Devuelve el texto del error, o null si salió bien. */
  onContinuar: (fecha: Fecha) => Promise<string | null>;
};

/** Pide o corrige el día del cobro. Tarjeta centrada de 560 px en escritorio. */
export function PantallaFecha({ suscripcion, codigo, ahora, onContinuar }: Props) {
  const [fecha, setFecha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const limites = limitesDeFecha(ahora);
  const valida = fechaEnRango(fecha, limites);

  const continuar = async () => {
    if (!valida || enviando) return;
    setEnviando(true);
    setError(null);
    const problema = await onContinuar(fecha);
    if (problema) {
      setError(problema);
      setEnviando(false);
    }
    // Si salió bien, la página vuelve sola a mostrar al equipo.
  };

  return (
    <Tarjeta como="section" className="mx-auto grid w-full max-w-[560px] animate-aparecer gap-4" aria-labelledby="titulo-fecha">
      {/* El Lector leyó la captura y es quien pide la fecha. Solo la pregunta lleva cursiva; los avisos, no. */}
      <CabezaEstado agente="lector" />
      <div className="flex flex-col gap-2.5">
        <div id="titulo-fecha">
          <TituloPantalla destacada={codigo === 'FALTA_FECHA_COBRO' ? 'día' : undefined}>{TITULO_FECHA[codigo]}</TituloPantalla>
        </div>
        <p className="text-lg text-pretty text-muted">{bajadaFecha(codigo, fechaLeida(suscripcion))}</p>
      </div>

      <Campo
        etiqueta="Día del cobro"
        type="date"
        value={fecha}
        min={limites.minimo}
        max={limites.maximo}
        onChange={e => setFecha(e.target.value)}
        disabled={enviando}
      />
      {fecha !== '' && !valida && <p role="alert" className="rl-aviso rl-aviso--turn">Elige un día entre hoy y los próximos 30 días.</p>}
      {error && <p role="alert" className="rl-aviso rl-aviso--error">{error}</p>}

      <Boton bloque disabled={!valida || enviando} onClick={() => void continuar()}>
        <CalendarCheck aria-hidden /> {enviando ? 'Enviando…' : 'Continuar'}
      </Boton>

      <div className="grid justify-items-start">
        <Link href="/suscripcion" className="rl-enlace gap-2"><ImageUp aria-hidden className="size-5 shrink-0" /> Subir otra captura</Link>
        {codigo === 'COBRO_YA_PASO' && (
          <Link href="/" className="rl-enlace gap-2"><ReceiptText aria-hidden className="size-5 shrink-0" /> Hacer un reclamo</Link>
        )}
      </div>
    </Tarjeta>
  );
}
