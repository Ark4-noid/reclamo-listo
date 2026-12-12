import type { ConfigEntrada } from '../entrada/motorEntrada';
import { CarruselReclamos } from './CarruselReclamos';
import { EscenasHeroe } from './EscenasHeroe';
import { MovimientoLanding } from './MovimientoLanding';
import { SeccionCierre } from './SeccionCierre';
import { SeccionEquipo } from './SeccionEquipo';
import { SeccionLimites } from './SeccionLimites';
import { SeccionPestanas } from './SeccionPestanas';
import { ALCANCE } from './textosLanding';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/**
 * La landing debajo de la entrada: las escenas ilustradas que enmarcan el héroe, las pestañas por tipo de reclamo,
 * la cinta de cosas que se reclaman, el equipo y su hilo, la confianza y el cierre. Una idea por bloque.
 * Las secciones son del servidor; el movimiento lo pone MovimientoLanding, que busca las marcas `data-*`.
 */
export function Landing({ config }: Props) {
  return (
    <div className={css.landing} data-landing>
      <EscenasHeroe />
      <p className={css.alcance}>{ALCANCE}</p>
      <SeccionPestanas config={config} />
      <CarruselReclamos config={config} />
      <SeccionEquipo />
      <SeccionLimites />
      <SeccionCierre />
      <MovimientoLanding />
    </div>
  );
}
