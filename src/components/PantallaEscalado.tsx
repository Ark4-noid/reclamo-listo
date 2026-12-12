import type { Caso } from '@/contracts';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { Kicker } from './caso/Kicker';
import { TituloPantalla } from './caso/TituloPantalla';
import { AdjuntosTramite } from './escalamiento/AdjuntosTramite';
import { BotonPortal } from './escalamiento/BotonPortal';
import { CabezaEstado } from './flujos/CabezaEstado';
import { PasosTramite } from './escalamiento/PasosTramite';
import { TextoTramite } from './escalamiento/TextoTramite';
import { TRAMITE, bajadaEscalamiento } from './escalamiento/tramite';

type Props = { caso: Caso };

/**
 * Escalado (boceto, pantalla 8): la queja ante Profeco (en Chile, el reclamo ante el SERNAC), ya escrita.
 * La presenta la persona: dejamos el texto, lo que adjuntar y los pasos. Sin logos ni colores de la institución.
 * Escritorio: dos columnas 7/5, el texto a la izquierda; documentos, pasos y portal a la derecha, fijos.
 */
export function PantallaEscalado({ caso }: Props) {
  const { escalamiento, hechos } = caso;
  if (!escalamiento || !hechos) return null;
  const tramite = TRAMITE[escalamiento.organismo];

  return (
    <div className="flex animate-aparecer flex-col gap-5 lg:gap-7">
      {/* El Detective encontró dónde seguir; presentarlo le toca a la persona. */}
      <div className="flex flex-col gap-3">
        <CabezaEstado agente="detective"><ChipEstado estado="te-toca" /></CabezaEstado>
        <TituloPantalla destacada={tramite.titulo.endsWith('listo') ? 'listo' : 'lista'} bajada={bajadaEscalamiento(escalamiento, hechos.tienda)}>
          {tramite.titulo}
        </TituloPantalla>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
        <Tarjeta como="section" aria-labelledby="titulo-texto-tramite" className="flex min-w-0 flex-col gap-3">
          <Kicker id="titulo-texto-tramite">{tramite.etiquetaTexto}</Kicker>
          <TextoTramite texto={escalamiento.texto} />
        </Tarjeta>
        <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <Tarjeta>
            <AdjuntosTramite casoId={caso.id} tienda={hechos.tienda} documentos={escalamiento.documentos} titulo="h2" idTitulo="titulo-adjuntar" />
          </Tarjeta>
          <Tarjeta>
            <PasosTramite pasos={escalamiento.pasos} titulo="h2" idTitulo="titulo-pasos" />
          </Tarjeta>
          {escalamiento.portalUrl && <BotonPortal url={escalamiento.portalUrl} nombre={escalamiento.portalNombre} />}
        </div>
      </div>
    </div>
  );
}
