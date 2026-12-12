'use client';

import { useState } from 'react';
import type { Cobro } from '@/contracts';
import { monto } from '@/lib/fechas';
import { Kicker } from '@/components/caso/Kicker';
import { BurbujaFlujo } from '@/components/flujos/BurbujaFlujo';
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
  const [aviso, setAviso] = useState<string | null>(null);
  const fila = (n: number) => cobro.movimientos.find(m => m.n === n);
  // Una carta, un destinatario: un reclamo junta cargos de un solo comercio (revisión #80, hallazgo 3).
  const comercioElegido = elegidos.length ? fila(elegidos[0]!)?.comercioNormalizado : null;
  const alternar = (n: number) => {
    if (elegidos.includes(n)) { setAviso(null); setElegidos(elegidos.filter(x => x !== n)); return; }
    const otro = comercioElegido && fila(n)?.comercioNormalizado !== comercioElegido;
    if (otro) { setAviso(`Un reclamo es para un solo comercio. Para reclamar a ${fila(n)?.comercio ?? 'otro comercio'}, haz otro reclamo.`); return; }
    if (elegidos.length >= 5) { setAviso('Hasta cinco cobros por reclamo.'); return; }
    setAviso(null);
    setElegidos([...elegidos, n]);
  };
  const total = cobro.movimientos.filter(m => elegidos.includes(m.n)).reduce((s, m) => s + Math.round(m.monto * 100), 0) / 100;
  return (
    <div className="flex flex-col gap-4">
      {/* Pregunta el Lector: es quien leyó el estado de cuenta. */}
      <BurbujaFlujo
        agente="lector"
        pregunta="¿Cuál de estos cobros quieres reclamar?"
        destacada="reclamar"
        bajada="Revísalo tú: marca solo los que no corresponden, de un mismo comercio. No reclamamos nada que no elijas."
      />
      {cobro.anomalias.length > 0 && (
        <Tarjeta turno className="flex flex-col gap-2">
          <Kicker>Lo que vimos</Kicker>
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
        {' '}Hasta cinco, de un solo comercio.
      </p>
      {aviso && <p role="alert" className="rl-aviso rl-aviso--error">{aviso}</p>}
      <Boton bloque disabled={ocupado || elegidos.length === 0} onClick={() => alConfirmar(elegidos)}>Reclamar estos cobros</Boton>
    </div>
  );
}
