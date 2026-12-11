'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';

type Props = {
  inicial: string | null;
  /** Error que devolvió el servidor para este campo (DATOS_INVALIDOS con campo fechaVuelo). */
  errorExterno?: string;
  onResponder: (fecha: string) => void;
};

/** Hoy en la zona de la persona, como AAAA-MM-DD. */
function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** «¿Qué día era tu vuelo?»: solo cuando el pase no la trae. La persona la elige; nunca se inventa. */
export function CampoFechaVuelo({ inicial, errorExterno, onResponder }: Props) {
  const [fecha, setFecha] = useState(inicial ?? '');
  const [error, setError] = useState<string | undefined>();
  const hoy = hoyLocal();

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      setError('Elige el día de tu vuelo.');
      return;
    }
    if (fecha > hoy) {
      setError('La fecha no puede ser posterior a hoy.');
      return;
    }
    onResponder(fecha);
  }

  return (
    <form className="grid gap-4" onSubmit={enviar} noValidate>
      <Campo
        id="campo-fechaVuelo"
        etiqueta="Fecha del vuelo"
        ayuda="No la encontramos en tu pase de abordar. Elige el día en que debías volar; está en el correo de tu reserva."
        type="date"
        max={hoy}
        min="2000-01-01"
        value={fecha}
        error={error ?? errorExterno}
        onChange={e => { setFecha(e.target.value); setError(undefined); }}
        name="fechaVuelo"
        className="min-h-11"
      />
      <Boton type="submit" bloque className="sm:w-auto sm:justify-self-start">
        Seguir
        <ArrowRight aria-hidden />
      </Boton>
    </form>
  );
}
