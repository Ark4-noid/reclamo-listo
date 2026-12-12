import { TituloPantalla } from '../caso/TituloPantalla';
import { IndiceGuia } from './IndiceGuia';
import { SeccionCaminosGuia } from './SeccionCaminosGuia';
import { SeccionCartaGuia } from './SeccionCartaGuia';
import { SeccionDeska } from './SeccionDeska';
import { SeccionDespues } from './SeccionDespues';
import { SeccionEmpezar } from './SeccionEmpezar';
import { SeccionEquipoGuia } from './SeccionEquipoGuia';
import { SeccionMisCasosGuia } from './SeccionMisCasosGuia';
import { SeccionKit } from './SeccionKit';
import { SeccionPreguntas } from './SeccionPreguntas';
import { SeccionPrivacidad } from './SeccionPrivacidad';
import { SeccionQueEs } from './SeccionQueEs';
import { VideoGuia } from './VideoGuia';
import type { ConfigGuia } from './secciones';

type Props = { config: ConfigGuia };

/**
 * Guía de uso (`/guia`): el video arriba y, debajo, el manual para la persona usuaria, con índice lateral fijo en
 * escritorio y plegable en celular. Describe solo lo que está encendido: los caminos salen de las banderas.
 */
export function PantallaGuia({ config }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 pt-6 pb-12 md:px-6 lg:px-8 lg:pt-8">
      <TituloPantalla destacada="uso" bajada="Todo lo que hace Reclamo Listo hoy, paso a paso: desde la foto hasta el seguimiento.">
        Guía de uso
      </TituloPantalla>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-12">
        <IndiceGuia />
        <div className="grid min-w-0 grid-cols-1 gap-12">
          <VideoGuia />
          <SeccionQueEs />
          <SeccionEmpezar />
          <SeccionKit />
          <SeccionCaminosGuia config={config} />
          <SeccionEquipoGuia />
          <SeccionCartaGuia />
          <SeccionDespues />
          <SeccionMisCasosGuia recuperarPorCorreo={config.recuperarPorCorreo} />
          <SeccionPrivacidad />
          <SeccionDeska />
          <SeccionPreguntas />
        </div>
      </div>
    </main>
  );
}
