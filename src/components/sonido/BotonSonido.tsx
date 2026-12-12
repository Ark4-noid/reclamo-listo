'use client';

import { Volume2, VolumeX } from 'lucide-react';
import { sonidos } from './sonidos';
import { useSilenciado } from './useSonidosCaso';

/** Silencia (o vuelve a encender) los sonidos del caso. La preferencia queda en este navegador. */
export function BotonSonido() {
  const silenciado = useSilenciado();
  const Icono = silenciado ? VolumeX : Volume2;
  return (
    <button
      type="button"
      aria-pressed={silenciado}
      aria-label="Silenciar sonidos"
      title={silenciado ? 'Sonidos silenciados' : 'Silenciar sonidos'}
      onClick={() => sonidos.silenciar(!silenciado)}
      className="inline-flex size-11 flex-none items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-text aria-pressed:text-text"
    >
      <Icono aria-hidden className="size-5" strokeWidth={2} />
    </button>
  );
}
