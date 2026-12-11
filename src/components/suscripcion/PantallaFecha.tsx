'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck, ImageUp, ReceiptText } from 'lucide-react';
import type { Fecha } from '@/contracts';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { Tarjeta } from '../ui/Tarjeta';
import type { SuscripcionVista } from './vistaSuscripcion';
import { TITULO_FECHA, bajadaFecha, fechaEnRango, fechaLeida, limitesDeFecha, type CodigoFecha } from './textosSuscripcion';

type Props = {
  suscripcion: SuscripcionVista;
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
      <div className="grid gap-2">
        <h1 id="titulo-fecha" className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-balance lg:text-[34px] lg:leading-[1.15]">
          {TITULO_FECHA[codigo]}
        </h1>
        <p className="text-lg text-muted">{bajadaFecha(codigo, fechaLeida(suscripcion))}</p>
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
      {fecha !== '' && !valida && <p role="alert" className="aviso-ambar">Elige un día entre hoy y los próximos 30 días.</p>}
      {error && <p role="alert" className="aviso-rojo">{error}</p>}

      <Boton bloque disabled={!valida || enviando} onClick={() => void continuar()}>
        <CalendarCheck aria-hidden /> {enviando ? 'Enviando…' : 'Continuar'}
      </Boton>

      <div className="grid justify-items-start">
        <Link href="/suscripcion" className="enlace gap-2"><ImageUp aria-hidden className="size-5 shrink-0" /> Subir otra captura</Link>
        {codigo === 'COBRO_YA_PASO' && (
          <Link href="/" className="enlace gap-2"><ReceiptText aria-hidden className="size-5 shrink-0" /> Hacer un reclamo</Link>
        )}
      </div>
    </Tarjeta>
  );
}
