'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Caso, RespuestaSeguimiento } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { Boton } from '@/components/ui/Boton';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from './caso/TituloPantalla';

type Respuesta = RespuestaSeguimiento;

type Props = {
  caso: Caso;
  /** Devuelve el texto del error, o null si salió bien. */
  onResponder: (respuesta: Respuesta) => Promise<string | null>;
};

/**
 * Seguimiento: tarjeta de tinta centrada, de 560 px, con las tres respuestas reales: botón claro, botón con borde y
 * enlace. Cada una se registra como lo que es: «Me respondieron, pero no me sirve» no es «No me han respondido» (N1).
 * En celular van apilados; en escritorio, los dos botones lado a lado. Al responder, la pantalla cambia y
 * PantallaCaso lleva el foco al título nuevo (N5).
 */
export function PantallaSeguimiento({ caso, onResponder }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tienda = caso.hechos?.tienda ?? 'la tienda';
  const enviadoEn = caso.envio?.enviadoEn ?? caso.actualizadoEn;
  const fechaEnvio = fechaSinAnio(hoyEn((caso.pais ?? 'MX'), new Date(enviadoEn)));

  const responder = async (respuesta: Respuesta) => {
    if (enviando) return;
    setEnviando(true);
    setError(null);
    const fallo = await onResponder(respuesta);
    // Si salió bien, la página cambia sola de pantalla.
    setError(fallo);
    setEnviando(false);
  };

  return (
    // Tarjeta de tinta: es la voz de la persona, sin personaje dentro. En oscuro se invierte sola.
    <Tarjeta className="rl-tinta mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4 lg:p-7">
      <ChipEstado estado="te-toca" className="self-start" />
      <div className="flex flex-col gap-2.5">
        <TituloPantalla>¿Ya te respondió <em>{tienda}</em>?</TituloPantalla>
        <p className="text-base text-pretty">Enviamos tu reclamo el {fechaEnvio}. Revisa tu correo y cuéntanos.</p>
      </div>

      {error && <p role="alert" className="rounded-md bg-error-bg p-3 text-error-fg">{error}</p>}

      <div className="grid gap-2.5 lg:grid-cols-2">
        <Boton className="rl-btn--claro" disabled={enviando} onClick={() => void responder('resuelto')}>
          <Check aria-hidden />
          Sí, se resolvió
        </Boton>
        <Boton className="rl-btn--borde" disabled={enviando} onClick={() => void responder('sin_respuesta')}>
          <X aria-hidden />
          No me han respondido
        </Boton>
      </div>
      <button
        type="button"
        className="inline-flex min-h-11 items-center self-start text-left font-bold underline underline-offset-4 disabled:opacity-60"
        disabled={enviando}
        onClick={() => void responder('no_sirve')}
      >
        Me respondieron, pero no me sirve
      </button>
    </Tarjeta>
  );
}
