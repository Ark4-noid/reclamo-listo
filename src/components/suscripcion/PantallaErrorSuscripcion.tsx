'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ImageUp, RotateCw } from 'lucide-react';
import type { ErrorVisibleSuscripcion } from './motorSuscripcion';
import { salidaDelError } from './textosSuscripcion';

type Props = {
  error: ErrorVisibleSuscripcion;
  /** Repite la corrida. Devuelve el texto del error, o null si salió bien. */
  onReintentar: () => Promise<string | null>;
};

export function PantallaErrorSuscripcion({ error, onReintentar }: Props) {
  const [reintentando, setReintentando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);

  const reintentar = async () => {
    if (reintentando) return;
    setReintentando(true);
    setProblema(await onReintentar());
    setReintentando(false);
  };
  const salida = salidaDelError(error.codigo);

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">No pudimos dejar listo tu aviso</h1>
      <p role="alert" className="aviso-rojo text-lg">{problema ?? error.mensaje}</p>
      {salida === 'subir_captura' ? (
        <Link href="/suscripcion" className="boton"><ImageUp aria-hidden className="size-5" /> Subir otra captura</Link>
      ) : salida === 'empezar_de_nuevo' ? (
        <Link href="/suscripcion" className="boton">Empezar de nuevo</Link>
      ) : (
        <button type="button" className="boton" onClick={() => void reintentar()} disabled={reintentando}>
          <RotateCw aria-hidden className="size-5" /> {reintentando ? 'Intentando…' : 'Intentar de nuevo'}
        </button>
      )}
    </div>
  );
}
