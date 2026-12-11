'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Caso } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { Boton } from '@/components/ui/Boton';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from './caso/TituloPantalla';

type Respuesta = 'resuelto' | 'sin_respuesta';

type Props = {
  caso: Caso;
  /** Devuelve el texto del error, o null si salió bien. */
  onResponder: (respuesta: Respuesta) => Promise<string | null>;
};

/** Seguimiento (boceto, pantalla 7): tarjeta centrada de 560 px; los dos botones a todo el ancho o lado a lado. */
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
    <Tarjeta turno className="mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4">
      <ChipEstado estado="te-toca" className="self-start" />
      <TituloPantalla bajada={`Enviamos tu reclamo el ${fechaEnvio}. Revisa tu correo y cuéntanos.`}>
        ¿Te respondió {tienda}?
      </TituloPantalla>

      {error && <p role="alert" className="aviso-rojo">{error}</p>}

      <div className="grid gap-2.5 lg:grid-cols-2">
        <Boton disabled={enviando} onClick={() => void responder('resuelto')}>
          <Check aria-hidden />
          Sí, se resolvió
        </Boton>
        <Boton variante="secundario" disabled={enviando} onClick={() => void responder('sin_respuesta')}>
          <X aria-hidden />
          No me han respondido
        </Boton>
      </div>
      <button type="button" className="enlace self-start text-left" disabled={enviando} onClick={() => void responder('sin_respuesta')}>
        Me respondieron, pero no me sirve
      </button>
    </Tarjeta>
  );
}
