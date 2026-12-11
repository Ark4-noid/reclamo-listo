'use client';

import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { BotonCopiar } from '../BotonCopiar';
import { Boton } from '../ui/Boton';
import { clasesBoton } from '../ui/clasesBoton';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { LineaTiempoSuscripcion } from './LineaTiempoSuscripcion';
import { NotaDemo } from './NotaDemo';
import { Plegable } from './Plegable';
import { ResumenSuscripcion } from './ResumenSuscripcion';
import { RotuloAdelanto } from './RotuloAdelanto';
import { diaDelAviso, lineaDeTiempo, notaDelAviso } from './textosSuscripcion';
import type { SuscripcionVista } from './vistaSuscripcion';

type Props = {
  suscripcion: SuscripcionVista;
  /** Lleva a «Tú decides» sin esperar el aviso. */
  onDecidirAhora: () => void;
};

/** `vigilando`: dos columnas 7/5 en escritorio. Izquierda, el aviso; derecha, lo entendido y «Decidir ahora». */
export function PantallaVigilando({ suscripcion, onDecidirAhora }: Props) {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.href), []);

  const { datos, canal, solicitud, aviso } = suscripcion;
  if (!datos || !canal || !solicitud || !aviso || !suscripcion.persona) return null;

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <div className="grid gap-4">
        <div className="grid gap-2">
          <h1 className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-balance lg:text-[34px] lg:leading-[1.15]">
            Listo. Te avisamos el {diaDelAviso(aviso)}.
          </h1>
          <p className="max-w-[60ch] text-lg text-muted">
            Un día antes del cobro, con la cancelación lista. No cancelamos nada sin que tú lo decidas.
          </p>
        </div>

        <RotuloAdelanto aviso={aviso} conFechaReal />
        <LineaTiempoSuscripcion hitos={lineaDeTiempo(suscripcion)} />
        <p className="break-words">{notaDelAviso(aviso)}</p>

        <footer className="grid gap-2 border-t border-line pt-4">
          <p className="text-muted">
            Guarda este enlace:
            <span className="block break-all text-text">{url}</span>
          </p>
          <BotonCopiar texto={url} etiqueta="Copiar enlace" className={clasesBoton({ variante: 'secundario', className: 'lg:justify-self-start' })} />
        </footer>
      </div>

      <div className="grid gap-4 lg:sticky lg:top-6">
        <ResumenSuscripcion datos={datos} />
        <Plegable titulo="Lo que dejamos preparado">
          <DondeSeCancela canal={canal} servicio={datos.servicio} sinMarco />
          <HojaSolicitud solicitud={solicitud} persona={suscripcion.persona} />
        </Plegable>
        <Boton variante="secundario" bloque onClick={onDecidirAhora}>
          <Zap aria-hidden />
          Decidir ahora
        </Boton>
        {canal.demostracion && <NotaDemo>{datos.servicio} es un servicio de demostración. No existe.</NotaDemo>}
      </div>
    </div>
  );
}
