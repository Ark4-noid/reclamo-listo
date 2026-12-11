'use client';

import { useState } from 'react';
import type { Cobro } from '@/contracts';
import { monto } from '@/lib/fechas';
import { Boton } from '@/components/ui/Boton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { ListaMovimientos } from './ListaMovimientos';

type Props = { cobro: Cobro; ocupado: boolean; alConfirmar: (senalados: number[]) => void };

/**
 * «Revísalo tú» (§4, COBRO_NO_ENCONTRADO): lo que vimos, explicado, y la persona elige qué reclamar.
 * Nada viene marcado de antemano: preferimos no detectar a reclamar un cobro legítimo.
 */
export function SeleccionCobros({ cobro, ocupado, alConfirmar }: Props) {
  const [elegidos, setElegidos] = useState<number[]>([]);
  const alternar = (n: number) =>
    setElegidos(a => (a.includes(n) ? a.filter(x => x !== n) : a.length >= 5 ? a : [...a, n]));
  const total = cobro.movimientos.filter(m => elegidos.includes(m.n)).reduce((s, m) => s + Math.round(m.monto * 100), 0) / 100;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-balance lg:text-3xl">¿Cuál de estos cobros quieres reclamar?</h1>
        <p className="text-lg text-muted">Revísalo tú: marca solo los que no corresponden. No reclamamos nada que no elijas.</p>
      </div>
      {cobro.anomalias.length > 0 && (
        <Tarjeta turno className="flex flex-col gap-2">
          <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">Lo que vimos</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {cobro.anomalias.map((a, i) => <li key={i}>{a.texto}</li>)}
          </ul>
        </Tarjeta>
      )}
      <Tarjeta relleno={false} className="overflow-hidden">
        <ListaMovimientos cobro={cobro} seleccion={{ elegidos, alCambiar: alternar }} />
      </Tarjeta>
      <p role="status" className="text-[15px] text-muted">
        {elegidos.length ? `Elegiste ${elegidos.length} ${elegidos.length === 1 ? 'cobro' : 'cobros'}: ${monto(total, 'MXN')}.` : 'Aún no eliges ningún cobro.'}
        {' '}Hasta cinco.
      </p>
      <Boton bloque disabled={ocupado || elegidos.length === 0} onClick={() => alConfirmar(elegidos)}>Reclamar estos cobros</Boton>
    </div>
  );
}
