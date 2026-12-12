import type { ConfigEntrada } from '../entrada/motorEntrada';
import { MovimientoLanding } from './MovimientoLanding';
import { SeccionCaminos } from './SeccionCaminos';
import { SeccionCarta } from './SeccionCarta';
import { SeccionCierre } from './SeccionCierre';
import { SeccionComo } from './SeccionComo';
import { SeccionEquipo } from './SeccionEquipo';
import { SeccionLimites } from './SeccionLimites';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/**
 * La landing debajo de la entrada (decisión 2 de docs/diseno/decisiones-alineacion.md): manifiesto, equipo,
 * cómo trabaja, carta, para qué sirve, confianza y cierre. Una idea por bloque. Las secciones son del servidor;
 * el movimiento lo pone MovimientoLanding, que busca los `data-revela` y no pinta nada.
 */
export function Landing({ config }: Props) {
  return (
    <div className={css.landing} data-landing>
      <p className={css.manifiesto} data-revela>
        No es un chat. Es un <em className="rl-em">equipo</em> que revisa cada dato y escribe por ti.
      </p>
      <SeccionEquipo />
      <SeccionComo />
      <SeccionCarta />
      <SeccionCaminos config={config} />
      <SeccionLimites />
      <SeccionCierre />
      <MovimientoLanding />
    </div>
  );
}
