import type { ConfigEntrada } from '../entrada/motorEntrada';
import { Apertura } from './Apertura';
import { SeccionCaminos } from './SeccionCaminos';
import { SeccionCarta } from './SeccionCarta';
import { SeccionCierre } from './SeccionCierre';
import { SeccionComo } from './SeccionComo';
import { SeccionEquipo } from './SeccionEquipo';
import { SeccionLimites } from './SeccionLimites';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/**
 * La landing V3 debajo de la entrada de la app (decisión 2 de docs/diseno/decisiones-alineacion.md):
 * anclas y manifiesto, equipo, cómo trabaja, carta, para qué sirve, confianza y cierre.
 */
export function Landing({ config }: Props) {
  return (
    <div className={css.landing}>
      <Apertura />
      <SeccionEquipo />
      <SeccionComo />
      <SeccionCarta />
      <SeccionCaminos config={config} />
      <SeccionLimites />
      <SeccionCierre />
    </div>
  );
}
