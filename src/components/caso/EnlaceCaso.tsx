'use client';

import { useEffect, useState } from 'react';
import { clasesBoton } from '@/components/ui/clasesBoton';
import { BotonCopiar } from '../BotonCopiar';

/** «Este enlace es tu caso» (.copy del boceto): la dirección de la página y «Copiar enlace». */
export function EnlaceCaso() {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.href), []);

  return (
    <section aria-labelledby="titulo-enlace" className="flex flex-col gap-2.5 rounded-md bg-surface-2 p-4 text-[15px]">
      <h2 id="titulo-enlace" className="font-sans text-base font-bold tracking-normal">
        No necesitas cuenta. Este enlace es tu caso: guárdalo.
      </h2>
      <p className="font-mono text-[14px] leading-snug break-all text-muted">{url}</p>
      <BotonCopiar texto={url} etiqueta="Copiar enlace" className={clasesBoton({ variante: 'secundario', pequeno: true, className: 'self-start' })} />
    </section>
  );
}
