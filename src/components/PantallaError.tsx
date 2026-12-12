'use client';

import { useState, type ReactNode } from 'react';
import type { CodigoError } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from './caso/TituloPantalla';
import { CabezaEstado } from './flujos/CabezaEstado';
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

/** Error (boceto, pantalla 20): tarjeta centrada de 560 px con el motivo, un botón con la salida y lo alcanzado. */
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
    <Tarjeta className="mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4">
      {/* El Coordinador da la cara por el equipo. Título de error: sin cursiva (regla de E.7). */}
      <CabezaEstado agente="coordinador"><ChipEstado estado="problema" /></CabezaEstado>
      <TituloPantalla>No pudimos terminar tu reclamo</TituloPantalla>
      <p role="alert" className="text-lg text-pretty">{error.mensaje}</p>
      {volver
        ? <EnlaceBoton href="/" bloque>{volver}</EnlaceBoton>
        : (
          <Boton bloque onClick={() => void reintentar()} disabled={reintentando}>
            {reintentando ? 'Intentando…' : 'Intentar de nuevo'}
          </Boton>
        )}
      {children}
    </Tarjeta>
  );
}
