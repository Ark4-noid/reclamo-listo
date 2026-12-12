'use client';

import { useState } from 'react';
import type { Carta } from '@/contracts';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { Tarjeta } from '../ui/Tarjeta';

/** Largos máximos de `EditarCartaPeticion` (contrato de C0). */
const MAX_HECHOS = 500;
const MAX_PETICION = 400;

type Props = {
  carta: Carta;
  /** Devuelve el texto del error, o null si se guardó. */
  onGuardar: (cambios: { hechos: string; peticion: string }) => Promise<string | null>;
  onCancelar: () => void;
  /** Con un 409 (la carta cambió) se ofrece recargar. Devuelve el texto del error si la lectura falla. */
  onRecargar: () => Promise<string | null>;
};

export const CARTA_CAMBIO = 'La carta cambió. Recárgala.';

/** «Editar la carta» (01 §4, R17): solo los dos párrafos del Redactor. Compra, ley y firma no se editan. */
export function EditorCarta({ carta, onGuardar, onCancelar, onRecargar }: Props) {
  const [hechos, setHechos] = useState(carta.parrafoFalla);
  const [peticion, setPeticion] = useState(carta.parrafoPeticion);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // La carta cambió en el servidor (409): se ofrece recargar hasta lograrlo, sin perder lo escrito.
  const [cambio, setCambio] = useState(false);

  const vacio = hechos.trim() === '' || peticion.trim() === '';
  const sinCambios = hechos.trim() === carta.parrafoFalla.trim() && peticion.trim() === carta.parrafoPeticion.trim();

  async function guardar() {
    if (guardando || vacio) return;
    if (sinCambios) {
      onCancelar();
      return;
    }
    setGuardando(true);
    setError(null);
    const mensaje = await onGuardar({ hechos: hechos.trim(), peticion: peticion.trim() });
    setGuardando(false);
    setError(mensaje);
    if (mensaje === CARTA_CAMBIO) setCambio(true);
  }

  async function recargar() {
    if (guardando) return;
    setGuardando(true);
    const mensaje = await onRecargar();
    setGuardando(false);
    if (mensaje !== null) setError(`${CARTA_CAMBIO} ${mensaje}`);
  }

  return (
    <Tarjeta como="section" aria-labelledby="titulo-editar" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="titulo-editar" className="text-xl font-bold">Editar la carta</h2>
        <p className="rl-help">Puedes cambiar lo que pasó y lo que pides. Los datos de tu compra, la ley y la firma no se editan. Antes de enviar revisamos otra vez montos, fechas y artículos.</p>
      </div>
      <Campo
        multilinea
        etiqueta="Lo que pasó"
        rows={5}
        maxLength={MAX_HECHOS}
        value={hechos}
        error={hechos.trim() === '' ? 'Este párrafo no puede quedar vacío.' : undefined}
        onChange={e => setHechos(e.target.value)}
      />
      <Campo
        multilinea
        etiqueta="Lo que pides"
        rows={3}
        maxLength={MAX_PETICION}
        value={peticion}
        error={peticion.trim() === '' ? 'Este párrafo no puede quedar vacío.' : undefined}
        onChange={e => setPeticion(e.target.value)}
      />
      {error && (
        <div role="alert" className="rl-aviso rl-aviso--error flex flex-col gap-2">
          <p>{error}</p>
          {cambio && (
            <Boton variante="secundario" pequeno className="self-start" onClick={() => void recargar()} disabled={guardando}>
              Recargar la carta
            </Boton>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton variante="secundario" onClick={() => void guardar()} disabled={guardando || vacio}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </Boton>
        <Boton variante="fantasma" onClick={onCancelar} disabled={guardando}>Cancelar</Boton>
      </div>
    </Tarjeta>
  );
}
