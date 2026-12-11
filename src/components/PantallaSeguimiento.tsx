'use client';

import { useState } from 'react';
import type { Caso } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';

type Respuesta = 'resuelto' | 'sin_respuesta';

type Props = {
  caso: Caso;
  /** Devuelve el texto del error, o null si salió bien. */
  onResponder: (respuesta: Respuesta) => Promise<string | null>;
};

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
    <div className="flex animate-aparecer flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold leading-tight">¿Te respondió {tienda}?</h1>
        <p className="text-lg text-tinta-suave">Enviamos tu reclamo el {fechaEnvio}. Revisa tu correo y cuéntanos.</p>
      </div>

      {error && <p role="alert" className="aviso-rojo">{error}</p>}

      <button type="button" className="boton" disabled={enviando} onClick={() => void responder('resuelto')}>
        Sí, se resolvió
      </button>
      <button type="button" className="boton-secundario min-h-13 text-lg" disabled={enviando} onClick={() => void responder('sin_respuesta')}>
        No me han respondido
      </button>
      <button type="button" className="enlace self-center text-center" disabled={enviando} onClick={() => void responder('sin_respuesta')}>
        Me respondieron, pero no me sirve
      </button>

    </div>
  );
}
