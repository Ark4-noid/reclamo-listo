'use client';

import { useEffect, useState } from 'react';
import { Check, Circle, Hourglass, Zap } from 'lucide-react';
import type { Suscripcion } from '@/contracts';
import { BotonCopiar } from '../BotonCopiar';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { ResumenSuscripcion } from './ResumenSuscripcion';
import { RotuloAdelanto } from './RotuloAdelanto';
import { diaDelAviso, lineaDeTiempo, notaDelAviso } from './textosSuscripcion';

type Props = {
  suscripcion: Suscripcion;
  /** Lleva a «Tú decides» sin esperar el aviso. */
  onDecidirAhora: () => void;
};

export function PantallaVigilando({ suscripcion, onDecidirAhora }: Props) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.href), []);

  const { datos, canal, solicitud, aviso } = suscripcion;
  if (!datos || !canal || !solicitud || !aviso || !suscripcion.persona) return null;

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">Listo. Te avisamos el {diaDelAviso(aviso)}.</h1>

      <RotuloAdelanto aviso={aviso} conFechaReal />
      <ResumenSuscripcion datos={datos} />

      <ol className="bloque flex flex-col gap-4">
        {lineaDeTiempo(suscripcion).map((hito, i) => (
          <li key={i} className="flex items-start gap-3">
            <span
              aria-hidden
              className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${hito.estado === 'hecho' ? 'bg-acento text-on-primary' : hito.estado === 'pendiente' ? 'bg-ambar-suave text-ambar' : 'bg-fondo text-tinta-suave'}`}
            >
              {hito.estado === 'hecho' && <Check className="size-4.5" strokeWidth={3} />}
              {hito.estado === 'pendiente' && <Hourglass className="size-4" />}
              {hito.estado === 'eventual' && <Circle className="size-4" />}
            </span>
            <p className="min-w-0 break-words">
              <span className="block font-semibold">{hito.cuando}</span>
              <span className={hito.estado === 'eventual' ? 'text-tinta-suave' : ''}>{hito.texto}</span>
            </p>
          </li>
        ))}
      </ol>

      <p className="break-words">{notaDelAviso(aviso)}</p>

      <details className="rounded-2xl border border-borde bg-papel">
        <summary className="flex min-h-13 cursor-pointer items-center px-4 py-3 font-semibold text-acento-fuerte">Lo que dejamos preparado</summary>
        <div className="flex flex-col gap-4 px-3 pb-4">
          <DondeSeCancela canal={canal} servicio={datos.servicio} />
          <HojaSolicitud solicitud={solicitud} persona={suscripcion.persona} />
        </div>
      </details>

      <button type="button" className="boton-secundario" onClick={onDecidirAhora}>
        <Zap aria-hidden className="size-5" /> Decidir ahora
      </button>

      <footer className="flex flex-col gap-2 border-t border-borde pt-4">
        <p className="text-tinta-suave">
          Guarda este enlace:
          <span className="block break-all">{url}</span>
        </p>
        <BotonCopiar texto={url} etiqueta="Copiar enlace" />
      </footer>
    </div>
  );
}
