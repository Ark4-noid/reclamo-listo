import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Resaltado } from './Resaltado';
import { Seccion } from './Seccion';
import { EQUIPO, HILO, RELATO_HILO } from './textosLanding';
import css from './landing.module.css';

const tinte = (agente: (typeof EQUIPO)[number]) => ({ '--tinte': colorPersonaje(agente).tinte }) as CSSProperties;

/**
 * Tu equipo trabaja junto: a la izquierda, el relevo de los siete en el orden en que se pasan el caso; a la derecha,
 * la vista previa del hilo del caso de demostración, donde cada mensaje llega al entrar en pantalla.
 */
export function SeccionEquipo() {
  return (
    <Seccion id="equipo" etiqueta="titulo-equipo" className={css.equipoCaja}>
      <EncabezadoSeccion
        id="titulo-equipo"
        rotulo="Tu equipo trabaja junto"
        titulo={
          <>
            Conoce a quienes llevan <em>tu caso</em>.
          </>
        }
      >
        Siete agentes de IA, cada uno con su rol.
      </EncabezadoSeccion>
      <div className={css.equipoCuerpo}>
        <div className={css.relevoCaja}>
          <ol className={css.relevo}>
            {EQUIPO.map(agente => {
              const { nombre, oficio } = AGENTES[agente];
              return (
                <li key={agente} className={css.relevoPaso} data-revela>
                  <span className={css.disco} style={tinte(agente)}>
                    <Personaje agente={agente} tam={44} />
                  </span>
                  <h3 className={css.nombre}>{nombre}</h3>
                  <p className={css.oficio}>{oficio}</p>
                </li>
              );
            })}
          </ol>
          <Link href="/guia" className={css.enlace}>
            Ver cómo funciona, paso a paso
          </Link>
        </div>

        <div className={css.hilo}>
          <p className={css.hiloCabeza}>
            <b>Pantalla de 55&quot;</b>
            <span>Caso de demostración</span>
          </p>
          <ol className={css.mensajes}>
            <li className={css.tuyo} data-revela>
              <p className={css.burbuja}>
                <span className="sr-only">Mariana: </span>
                {RELATO_HILO}
              </p>
            </li>
            {HILO.map(({ agente, texto }) => (
              <li key={agente} className={css.mensaje} data-revela>
                <span className={css.disco} style={tinte(agente)}>
                  <Personaje agente={agente} tam={36} />
                </span>
                <p className={css.burbuja}>
                  <b>{AGENTES[agente].nombre}</b>
                  <Resaltado texto={texto} />
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Seccion>
  );
}
