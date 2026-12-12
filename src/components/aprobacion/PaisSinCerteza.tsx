'use client';

import { useState } from 'react';
import type { Pais } from '@/contracts';
import { Boton } from '../ui/Boton';
import { NOMBRE_PAIS, otroPais } from './reglasAprobacion';

type Props = {
  pais: Pais;
  /** Devuelve el texto del error, o null si el cambio salió bien. */
  onCambiar: (pais: Pais) => Promise<string | null>;
  deshabilitado: boolean;
};

/** País sin certeza (01 §3): la ley se eligió por la zona horaria o por supuesto. Un control pequeño para cambiarlo. */
export function PaisSinCerteza({ pais, onCambiar, deshabilitado }: Props) {
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otro = otroPais(pais);

  async function cambiar() {
    if (cambiando) return;
    setCambiando(true);
    setError(null);
    const mensaje = await onCambiar(otro);
    setCambiando(false);
    setError(mensaje);
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
      <p>
        Preparamos tu reclamo con la ley de <span className="font-bold">{NOMBRE_PAIS[pais]}</span>. ¿Compraste en {NOMBRE_PAIS[otro]}?
      </p>
      <Boton variante="secundario" pequeno className="self-start sm:self-auto" onClick={() => void cambiar()} disabled={deshabilitado || cambiando}>
        {cambiando ? 'Cambiando…' : `Cambiar a ${NOMBRE_PAIS[otro]}`}
      </Boton>
      {error && <p role="alert" className="rl-aviso rl-aviso--error sm:basis-full">{error}</p>}
    </div>
  );
}
