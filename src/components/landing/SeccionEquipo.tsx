import type { CSSProperties } from 'react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { EQUIPO } from './textosLanding';
import css from './landing.module.css';

/** El equipo: una ficha por agente, en el orden en que trabajan: quién es y qué hace. */
export function SeccionEquipo() {
  return (
    <Seccion id="equipo" etiqueta="titulo-equipo">
      <EncabezadoSeccion
        id="titulo-equipo"
        rotulo="El equipo"
        titulo={
          <>
            Conoce a quienes llevan <em>tu caso</em>.
          </>
        }
      />
      <ol className={css.equipo}>
        {EQUIPO.map(agente => {
          const { nombre, oficio } = AGENTES[agente];
          return (
            <li key={agente} className={css.ficha} style={{ '--tinte': colorPersonaje(agente).tinte } as CSSProperties} data-revela>
              <Personaje agente={agente} tam={96} />
              <div className={css.fichaTexto}>
                <h3 className={css.nombre}>{nombre}</h3>
                <p className={css.oficio}>{oficio}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Seccion>
  );
}
