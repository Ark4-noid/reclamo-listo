import { opcionesTipo, type ConfigEntrada } from '../entrada/motorEntrada';
import { TIPOS } from '../entrada/textosEntrada';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/**
 * Para qué sirve: solo los caminos que la app atiende hoy (las mismas banderas y los mismos textos que la entrada).
 * El ícono dice qué foto traer. Cada camino se enciende al entrar en pantalla (MovimientoLanding): la tarjeta sube
 * y el disco de su ícono se llena. Las tarjetas no son enlaces.
 */
export function SeccionCaminos({ config }: Props) {
  return (
    <Seccion id="caminos" etiqueta="titulo-caminos">
      <EncabezadoSeccion
        id="titulo-caminos"
        rotulo="Para qué sirve"
        titulo={
          <>
            Si te fallaron, <em>hay reclamo</em>.
          </>
        }
      />
      <ul className={css.caminos}>
        {opcionesTipo(config).map(t => {
          const { traer, para, Icono } = TIPOS[t];
          return (
            <li key={t} className={css.camino} data-camino>
              <span aria-hidden className={css.caminoIcono}>
                <span className={css.caminoLuz} data-camino-luz />
                <Icono data-camino-icono />
              </span>
              <h3>{traer}</h3>
              <p>{para}</p>
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}
