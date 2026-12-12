import type { CSSProperties } from 'react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { EQUIPO } from './textosLanding';
import css from './landing.module.css';

/** El equipo: una ficha por agente con tres niveles de texto (quién, qué hace, cómo habla). Ficha 78 del mapeo. */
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
      >
        Cada uno hace una sola cosa. Se pasan tu caso de mano en mano hasta que la carta está lista para que la leas.
      </EncabezadoSeccion>
      <ol className={css.equipo}>
        {EQUIPO.map(({ agente, frase }, i) => {
          const { nombre, oficio } = AGENTES[agente];
          return (
            <li key={agente} className={css.ficha} style={{ '--tinte': colorPersonaje(agente).tinte } as CSSProperties}>
              <Personaje agente={agente} tam={96} />
              <div className={css.fichaTexto}>
                <p className={css.orden}>
                  {i + 1} de {EQUIPO.length}
                </p>
                <h3 className={css.nombre}>{nombre}</h3>
                <p className={css.oficio}>{oficio}</p>
                <p className={css.frase}>{frase}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Seccion>
  );
}
