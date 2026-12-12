'use client';

import { useState, type FormEvent } from 'react';
import { Kicker } from '@/components/caso/Kicker';
import { Boton } from '@/components/ui/Boton';
import { Campo } from '@/components/ui/Campo';
import { Tarjeta } from '@/components/ui/Tarjeta';
import type { Moneda } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';

type Props = {
  tienda: string | null;
  producto: string | null;
  monto: number | null;
  moneda: Moneda | null;
  fechaCompra: string;
  fechaEntrega: string | null;
  /** R10 / EV-120: con la revocación estimada, se pide confirmar la entrega. */
  onConfirmarEntrega?: (fecha: string) => Promise<void>;
  /** Falta saber si fue a distancia: pregunta Sí / No. */
  onCanalCompra?: (aDistancia: boolean) => Promise<void>;
  hoy: string;
};

/** «Lo que entendimos» del ticket, con las preguntas que afinan los plazos. */
export function ResumenCompra(p: Props) {
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);

  async function correr(tarea: () => Promise<void>) {
    setOcupado(true);
    setError(undefined);
    try {
      await tarea();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar el dato. Inténtalo de nuevo.');
      setOcupado(false);
    }
  }

  function confirmar(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < p.fechaCompra || fecha > p.hoy) {
      setError('Elige una fecha entre la compra y hoy.');
      return;
    }
    const tarea = p.onConfirmarEntrega;
    if (tarea) void correr(() => tarea(fecha));
  }

  const filas: [string, string][] = [];
  if (p.tienda) filas.push(['Tienda', p.tienda]);
  if (p.producto) filas.push(['Producto', p.producto]);
  if (p.monto !== null && p.moneda) filas.push(['Monto', montoConMoneda(p.monto, p.moneda)]);
  filas.push(['Compra', fechaLarga(p.fechaCompra)]);
  filas.push(['Entrega', p.fechaEntrega ? fechaLarga(p.fechaEntrega) : 'No la sabemos']);

  return (
    <Tarjeta como="section" aria-labelledby="compra-titulo" className="flex flex-col gap-3">
      <Kicker id="compra-titulo">Lo que entendimos</Kicker>
      {/* Filas clave-valor con separador punteado (fila 29 del mapeo). */}
      <dl className="grid">
        {filas.map(([dt, dd]) => (
          <div key={dt} className="flex min-w-0 items-baseline justify-between gap-4 border-line py-2 [&+&]:border-t [&+&]:border-dashed">
            <dt className="shrink-0 text-[15px] text-muted">{dt}</dt>
            <dd className="min-w-0 text-right font-bold break-words">{dd}</dd>
          </div>
        ))}
      </dl>

      {p.onCanalCompra && (
        <fieldset className="flex flex-col gap-2">
          <legend className="rl-label">¿Lo compraste por internet o por teléfono?</legend>
          <div className="flex flex-wrap gap-2">
            <Boton variante="secundario" pequeno disabled={ocupado} onClick={() => { const t = p.onCanalCompra; if (t) void correr(() => t(true)); }}>Sí</Boton>
            <Boton variante="secundario" pequeno disabled={ocupado} onClick={() => { const t = p.onCanalCompra; if (t) void correr(() => t(false)); }}>No, en la tienda</Boton>
          </div>
        </fieldset>
      )}

      {p.onConfirmarEntrega && (
        <form onSubmit={confirmar} noValidate className="flex flex-col gap-2">
          <Campo
            etiqueta="¿Qué día lo recibiste?"
            ayuda="Con la fecha de entrega contamos desde el día correcto. Los días hábiles siguen siendo una estimación: no contamos feriados."
            type="date"
            name="fechaEntrega"
            min={p.fechaCompra}
            max={p.hoy}
            value={fecha}
            onChange={e => setFecha(e.target.value)}
            error={error}
          />
          <Boton type="submit" variante="secundario" disabled={ocupado}>Confirmar la fecha</Boton>
        </form>
      )}
      {!p.onConfirmarEntrega && error && <p role="alert" className="font-bold text-error-fg">{error}</p>}
      <p className="text-[15px] text-muted">No contamos feriados.</p>
    </Tarjeta>
  );
}
