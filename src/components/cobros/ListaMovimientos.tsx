import { Copy, Repeat } from 'lucide-react';
import type { Cobro } from '@/contracts';
import { fechaCorta } from '@/lib/fechas';
import { montoFila, parejas } from './textosCobro';

type Props = {
  cobro: Cobro;
  /** Con selección: casillas de 44 px, ninguna marcada de antemano (la persona elige). */
  seleccion?: { elegidos: readonly number[]; alCambiar: (n: number) => void };
};

/**
 * Filas del estado de cuenta (boceto «Cobro: aprobación»). La fila reclamada lleva borde maíz, ícono y palabra:
 * nunca solo color. Su pareja duplicada se ve en tinta normal; las demás, en gris.
 */
export function ListaMovimientos({ cobro, seleccion }: Props) {
  const duplicadas = parejas(cobro);
  const recurrentes = new Set(cobro.anomalias.filter(a => a.tipo === 'recurrente').flatMap(a => a.movimientos));
  const posibles = new Set(cobro.anomalias.filter(a => a.tipo === 'duplicado').flatMap(a => a.movimientos.slice(1)));
  return (
    <ul className="grid" aria-label="Cobros de tu estado de cuenta">
      {cobro.movimientos.map(m => {
        const reclamada = seleccion ? seleccion.elegidos.includes(m.n) : cobro.senalados.includes(m.n);
        const destacada = reclamada || (!seleccion && duplicadas.has(m.n));
        const rotulo = seleccion
          ? posibles.has(m.n) ? { icono: Copy, texto: 'Posible repetido' } : recurrentes.has(m.n) ? { icono: Repeat, texto: 'Mensual' } : null
          : reclamada ? { icono: Copy, texto: duplicadas.has(m.n) ? 'Repetido' : 'Lo reclamas' } : null;
        const contenido = (
          <>
            <span className="text-[15px]">{fechaCorta(m.fecha).replace(/ \d{4}$/, '')}</span>
            <span className="min-w-0 break-words">
              {m.comercio}
              {rotulo && (
                <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap text-[14px] font-bold text-turn-fg">
                  <rotulo.icono aria-hidden className="size-3.5" />{rotulo.texto}
                </span>
              )}
            </span>
            <span className={`whitespace-nowrap font-mono text-sm ${reclamada ? 'font-semibold' : ''}`}>{montoFila(m)}</span>
          </>
        );
        const columnas = seleccion ? 'grid-cols-[auto_56px_minmax(0,1fr)_auto]' : 'grid-cols-[56px_minmax(0,1fr)_auto]';
        // La fila reclamada lleva el borde de «te toca» (4 px en --ui-live), además del ícono y la palabra.
        const clases = `grid min-h-11 ${columnas} items-center gap-2.5 border-l-4 px-3.5 py-2.5 ${
          reclamada ? 'border-l-live bg-turn-bg text-text' : destacada ? 'border-l-transparent text-text' : 'border-l-transparent text-muted'}`;
        if (!seleccion) return <li key={m.n} className={`${clases} [&+&]:border-t [&+&]:border-t-line`}>{contenido}</li>;
        return (
          <li key={m.n} className="[&+&]:border-t [&+&]:border-t-line">
            <label className={`${clases} cursor-pointer`}>
              <input type="checkbox" className="size-5 accent-primary" checked={reclamada}
                onChange={() => seleccion.alCambiar(m.n)} aria-label={`Movimiento ${m.n}: ${m.comercio}, ${montoFila(m)}, ${fechaCorta(m.fecha)}`} />
              {contenido}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
