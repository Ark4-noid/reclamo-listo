import type { ConfigEntrada } from '../entrada/motorEntrada';
import { SeccionAprobar } from './SeccionAprobar';
import { SeccionCaminos } from './SeccionCaminos';
import { SeccionCierre } from './SeccionCierre';
import { SeccionCodigo } from './SeccionCodigo';
import { SeccionDeska } from './SeccionDeska';
import { SeccionEquipo } from './SeccionEquipo';
import { SeccionLimites } from './SeccionLimites';
import { SeccionSeguimiento } from './SeccionSeguimiento';
import { caminosEncendidos } from './textosLanding';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/** La landing debajo del héroe (direccion.md §5, S2 a S9). El héroe es la entrada única. */
export function Landing({ config }: Props) {
  return (
    <div className={css.landing}>
      <SeccionCaminos caminos={caminosEncendidos(config)} />
      <SeccionEquipo />
      <SeccionCodigo />
      <SeccionAprobar />
      <SeccionSeguimiento conChile={config.paisesHabilitados.includes('CL')} />
      <SeccionLimites />
      <SeccionDeska />
      <SeccionCierre />
    </div>
  );
}
