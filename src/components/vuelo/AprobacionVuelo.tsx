'use client';

import type { ComponentProps } from 'react';
import { FlaskConical } from 'lucide-react';
import { esAeroDemo } from '@/services/vuelos/aeroDemo';
import { vistaCompensacion } from '@/services/vuelos/vista';
import { PantallaAprobacion } from '../PantallaAprobacion';
import { AvisoCondicion } from './AvisoCondicion';
import { DatosVuelo } from './DatosVuelo';
import { TarjetaCompensacion } from './TarjetaCompensacion';

type Props = Omit<ComponentProps<typeof PantallaAprobacion>, 'contenidoTipo' | 'hechosTipo' | 'documentoTipo'>;

/**
 * Vuelo: la cifra y la carta (boceto, pantalla 14). Usa los huecos de la aprobación común (C3):
 * `contenidoTipo` lleva la cifra, la condición y la nota de la aerolínea ficticia; `hechosTipo`, los datos del vuelo.
 * Aprobar, nombre, correo y carta son los de PantallaAprobacion.
 */
export function AprobacionVuelo(props: Props) {
  const { caso } = props;
  const vuelo = caso.vuelo;
  const vista = vuelo?.compensacion && vuelo.situacion ? vistaCompensacion(vuelo.compensacion, vuelo.situacion) : null;
  const aerolinea = vuelo?.aerolinea ?? caso.hechos?.tienda ?? 'la aerolínea';
  const fuera = vuelo !== null && vuelo.compensacion === null;

  const contenido = vuelo && (
    <div className="flex flex-col gap-4" data-contenido-vuelo>
      {vista && <TarjetaCompensacion vista={vista} />}
      {fuera && <p className="rl-aviso rl-aviso--turn" data-fuera-de-alcance>{caso.derecho?.motivoFueraDeAlcance}</p>}
      {vista?.condicion && <AvisoCondicion texto={vista.condicion} />}
      {esAeroDemo(aerolinea) && (
        <p className="flex items-center gap-2 text-[15px] text-muted">
          <FlaskConical aria-hidden className="size-4" />
          Aero Demo es una aerolínea de demostración. No existe.
        </p>
      )}
    </div>
  );

  return (
    <PantallaAprobacion
      {...props}
      contenidoTipo={contenido || undefined}
      hechosTipo={vuelo ? <DatosVuelo vuelo={vuelo} /> : undefined}
      documentoTipo="pase de abordar"
    />
  );
}
