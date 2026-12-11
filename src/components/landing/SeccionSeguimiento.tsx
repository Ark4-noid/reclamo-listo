import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { frasesSeguimiento } from './textosLanding';
import css from './landing.module.css';

type Props = { conChile: boolean };

/** S6 · Después del envío. La tarjeta de Mis casos es una ilustración con los dos casos de demostración. */
export function SeccionSeguimiento({ conChile }: Props) {
  return (
    <Seccion id="seguimiento" etiqueta="titulo-seguimiento" className={css.dosColumnas}>
      <div className={css.columna}>
        <EncabezadoSeccion id="titulo-seguimiento" titulo="No te soltamos después del envío." />
        <ul className={css.frases}>
          {frasesSeguimiento(conChile).map(f => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </div>
      <div aria-hidden className={css.misCasos}>
        <p className={css.misCasosTitulo}>Mis casos</p>
        <div className={css.caso}>
          <span className={css.casoTexto}>
            <b>Pantalla de 55&quot; · Coppel</b>
            <span>Reclamar hasta el 23 de enero</span>
          </span>
          <span className="rl-chip rl-chip--sent">Enviado</span>
        </div>
        <div className={css.caso} data-turno>
          <span className={css.casoTexto}>
            <b>Prueba gratis de música</b>
            <span>El cobro llega el 15 de diciembre</span>
          </span>
          <span className="rl-chip rl-chip--turn">Te toca a ti</span>
        </div>
        <p className={css.pie}>Casos de demostración.</p>
      </div>
    </Seccion>
  );
}
