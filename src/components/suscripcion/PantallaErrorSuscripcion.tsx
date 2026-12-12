'use client';

import { useState } from 'react';
import { ImageUp, RotateCw } from 'lucide-react';
import { TituloPantalla } from '../caso/TituloPantalla';
import { CabezaEstado } from '../flujos/CabezaEstado';
import { ChipEstado } from '../ui/ChipEstado';
import { Boton } from '../ui/Boton';
import { EnlaceBoton } from '../ui/EnlaceBoton';
import { Tarjeta } from '../ui/Tarjeta';
import type { ErrorVisibleSuscripcion } from './motorSuscripcion';
import { salidaDelError } from './textosSuscripcion';

type Props = {
  error: ErrorVisibleSuscripcion;
  /** Repite la corrida. Devuelve el texto del error, o null si salió bien. */
  onReintentar: () => Promise<string | null>;
};

/** Título, motivo y una salida. Tarjeta centrada de 560 px en escritorio. */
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
    <Tarjeta como="section" className="mx-auto grid w-full max-w-[560px] animate-aparecer gap-4" aria-labelledby="titulo-error">
      <CabezaEstado agente="coordinador"><ChipEstado estado="problema" /></CabezaEstado>
      {/* Título de error: sin cursiva (regla de E.7). */}
      <div id="titulo-error"><TituloPantalla>No pudimos dejar listo tu aviso</TituloPantalla></div>
      <p role="alert" className="rl-aviso rl-aviso--error text-lg">{problema ?? error.mensaje}</p>
      {salida === 'subir_captura' ? (
        <EnlaceBoton href="/suscripcion" bloque><ImageUp aria-hidden /> Subir otra captura</EnlaceBoton>
      ) : salida === 'empezar_de_nuevo' ? (
        <EnlaceBoton href="/suscripcion" bloque>Empezar de nuevo</EnlaceBoton>
      ) : (
        <Boton bloque onClick={() => void reintentar()} disabled={reintentando}>
          <RotateCw aria-hidden /> {reintentando ? 'Intentando…' : 'Intentar de nuevo'}
        </Boton>
      )}
    </Tarjeta>
  );
}
