'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { leerMonto } from '@/services/vuelos/datos';

type Props = {
  inicial: number | null;
  /** Error que devolvió el servidor para este campo (DATOS_INVALIDOS con campo precioBoleto). */
  errorExterno?: string;
  onResponder: (precio: number) => void;
};

/** «¿Cuánto pagaste por el boleto?»: un monto en pesos, con la ayuda de dónde encontrarlo. */
export function CampoPrecio({ inicial, errorExterno, onResponder }: Props) {
  const [texto, setTexto] = useState(inicial ? String(inicial) : '');
  const [error, setError] = useState<string | undefined>();

  function enviar(e: FormEvent) {
    e.preventDefault();
    const monto = leerMonto(texto);
    if (monto === null) {
      setError('Escribe el monto en pesos, por ejemplo 1,749.00.');
      return;
    }
    onResponder(monto);
  }

  return (
    <form className="grid gap-4" onSubmit={enviar} noValidate>
      <Campo
        etiqueta="Precio del boleto, en pesos"
        ayuda="No aparece en tu pase de abordar. Está en el correo de tu compra."
        inputMode="decimal"
        autoComplete="off"
        placeholder="1,749.00"
        value={texto}
        id="campo-precioBoleto"
        error={error ?? errorExterno}
        onChange={e => { setTexto(e.target.value); setError(undefined); }}
        name="precioBoleto"
      />
      <Boton type="submit" bloque className="sm:w-auto sm:justify-self-start">
        Seguir
        <ArrowRight aria-hidden />
      </Boton>
    </form>
  );
}
