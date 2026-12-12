import { opcionesTipo, type ConfigEntrada } from '../entrada/motorEntrada';
import { TIPOS } from '../entrada/textosEntrada';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import css from './landing.module.css';

type Props = { config: ConfigEntrada };

/**
 * Para qué sirve: solo los caminos que la app atiende hoy (las mismas banderas y los mismos textos que la entrada).
 * El ícono dice qué foto traer; las tarjetas no son enlaces y no reaccionan al cursor. Ficha 80 del mapeo.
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
            <li key={t} className={css.camino}>
              <Icono aria-hidden />
              <h3>{traer}</h3>
              <p>{para}</p>
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}
