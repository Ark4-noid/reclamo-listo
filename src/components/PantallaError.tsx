'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { CodigoError } from '@/contracts';
import type { ErrorVisible } from './useCaso';

type Props = {
  error: ErrorVisible;
  onReintentar: () => Promise<void>;
  /** Lo que se alcanzó a hacer: las etapas terminadas siguen visibles. */
  children?: ReactNode;
};

const VOLVER_AL_INICIO: Partial<Record<CodigoError, string>> = {
  BOLETA_ILEGIBLE: 'Subir otra foto',
  FALTA_FECHA: 'Subir otra foto',
  RELATO_VACIO: 'Escribir qué pasó',
  TRANSCRIPCION_FALLO: 'Escribir qué pasó',
  SIN_REINTENTOS: 'Empezar de nuevo',
};

export function PantallaError({ error, onReintentar, children }: Props) {
  const [reintentando, setReintentando] = useState(false);
  const volver = VOLVER_AL_INICIO[error.codigo];

  const reintentar = async () => {
    setReintentando(true);
    try {
      await onReintentar();
    } finally {
      setReintentando(false);
    }
  };

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">No pudimos terminar tu reclamo</h1>
      <p role="alert" className="aviso-rojo text-lg">{error.mensaje}</p>
      {volver
        ? <Link href="/" className="boton">{volver}</Link>
        : (
          <button type="button" className="boton" onClick={() => void reintentar()} disabled={reintentando}>
            {reintentando ? 'Intentando…' : 'Intentar de nuevo'}
          </button>
        )}
      {children}
    </div>
  );
}
