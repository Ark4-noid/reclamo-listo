'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, ImageUp, ReceiptText } from 'lucide-react';
import type { Fecha, Suscripcion } from '@/contracts';
import { TITULO_FECHA, bajadaFecha, fechaEnRango, fechaLeida, limitesDeFecha, type CodigoFecha } from './textosSuscripcion';

type Props = {
  suscripcion: Suscripcion;
  codigo: CodigoFecha;
  /** Hora del servidor: los límites del campo no usan el reloj del teléfono. */
  ahora: string;
  /** Repite la corrida con la fecha. Devuelve el texto del error, o null si salió bien. */
  onContinuar: (fecha: Fecha) => Promise<string | null>;
};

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
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold leading-tight">{TITULO_FECHA[codigo]}</h1>
        <p className="text-lg text-tinta-suave">{bajadaFecha(codigo, fechaLeida(suscripcion))}</p>
      </div>

      <label className="flex flex-col gap-1">
        <span className="font-semibold">Día del cobro</span>
        <input
          type="date"
          value={fecha}
          min={limites.minimo}
          max={limites.maximo}
          onChange={e => setFecha(e.target.value)}
          disabled={enviando}
          className="min-h-12 w-full rounded-xl border border-borde bg-papel px-3 py-2.5"
        />
      </label>
      {fecha !== '' && !valida && <p role="alert" className="aviso-ambar">Elige un día entre hoy y los próximos 30 días.</p>}
      {error && <p role="alert" className="aviso-rojo">{error}</p>}

      <button type="button" className="boton" disabled={!valida || enviando} onClick={() => void continuar()}>
        <CalendarCheck aria-hidden className="size-5" /> {enviando ? 'Enviando…' : 'Continuar'}
      </button>

      <div className="flex flex-col">
        <Link href="/suscripcion" className="enlace self-start gap-2"><ImageUp aria-hidden className="size-5 shrink-0" /> Subir otra captura</Link>
        {codigo === 'COBRO_YA_PASO' && (
          <Link href="/" className="enlace self-start gap-2"><ReceiptText aria-hidden className="size-5 shrink-0" /> Hacer un reclamo</Link>
        )}
      </div>
    </div>
  );
}
