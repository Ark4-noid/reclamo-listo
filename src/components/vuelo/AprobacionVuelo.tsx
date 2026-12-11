'use client';

import { FlaskConical } from 'lucide-react';
import type { Caso } from '@/contracts';
import { esAeroDemo } from '@/services/vuelos/aeroDemo';
import { vistaCompensacion } from '@/services/vuelos/vista';
import { PantallaAprobacion } from '../PantallaAprobacion';
import type { EstadoEnvio } from '../useCaso';
import { AvisoCondicion } from './AvisoCondicion';
import { DatosVuelo } from './DatosVuelo';
import { TarjetaCompensacion } from './TarjetaCompensacion';

type Props = {
  caso: Caso;
  seguimientoPrevisto: string | null;
  envio: EstadoEnvio;
  onAprobar: () => void;
};

/**
 * Vuelo: la cifra y la carta (boceto, pantalla 14). Compone la aprobación común sin copiar su lógica:
 * la cifra, la condición y el vuelo van encima en celular y al costado en escritorio.
 */
export function AprobacionVuelo({ caso, seguimientoPrevisto, envio, onAprobar }: Props) {
  const vuelo = caso.vuelo;
  const vista = vuelo?.compensacion && vuelo.situacion ? vistaCompensacion(vuelo.compensacion, vuelo.situacion) : null;
  const aerolinea = vuelo?.aerolinea ?? caso.hechos?.tienda ?? 'la aerolínea';
  const fuera = vuelo !== null && vuelo.compensacion === null;

  const lateral = vuelo && (
    <>
      {vista && <TarjetaCompensacion vista={vista} />}
      {fuera && <p className="aviso-ambar" data-fuera-de-alcance>{caso.derecho?.motivoFueraDeAlcance}</p>}
      {vista?.condicion && <AvisoCondicion texto={vista.condicion} />}
      <DatosVuelo vuelo={vuelo} />
      {esAeroDemo(aerolinea) && (
        <p className="flex items-center gap-2 text-[15px] text-muted">
          <FlaskConical aria-hidden className="size-4" />
          Aero Demo es una aerolínea de demostración. No existe.
        </p>
      )}
    </>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-start lg:gap-8">
      <div className="grid gap-4 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-4">
        <p className="text-2xl font-bold text-balance lg:text-3xl">
          {vista?.cifra ? `Tu reclamo a ${aerolinea} está listo` : `Tu carta a ${aerolinea} está lista`}
        </p>
        {lateral}
      </div>
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <PantallaAprobacion caso={caso} seguimientoPrevisto={seguimientoPrevisto} envio={envio} onAprobar={onAprobar} />
      </div>
    </div>
  );
}
