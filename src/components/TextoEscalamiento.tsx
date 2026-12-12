import type { Escalamiento } from '@/contracts';
import { AdjuntosTramite } from './escalamiento/AdjuntosTramite';
import { BotonPortal } from './escalamiento/BotonPortal';
import { PasosTramite } from './escalamiento/PasosTramite';
import { TextoTramite } from './escalamiento/TextoTramite';
import { bajadaEscalamiento } from './escalamiento/tramite';

type Props = {
  casoId: string;
  escalamiento: Escalamiento;
  tienda: string;
};

/**
 * El trámite ante la autoridad, ya escrito, en una columna: texto para copiar, qué adjuntar, pasos y portal.
 * Va plegado en la pantalla de enviado. La pantalla de escalado usa las mismas piezas en dos columnas.
 */
export function TextoEscalamiento({ casoId, escalamiento, tienda }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px]">{bajadaEscalamiento(escalamiento, tienda)}</p>
      <TextoTramite texto={escalamiento.texto} />
      <AdjuntosTramite casoId={casoId} tienda={tienda} documentos={escalamiento.documentos} titulo="h3" idTitulo="titulo-adjuntar-plegado" />
      <PasosTramite pasos={escalamiento.pasos} titulo="h3" idTitulo="titulo-pasos-plegado" />
      {escalamiento.portalUrl && <BotonPortal url={escalamiento.portalUrl} nombre={escalamiento.portalNombre} />}
    </div>
  );
}
