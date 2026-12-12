import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Resaltado } from './Resaltado';
import { Seccion } from './Seccion';
import { HILO, PASOS_COMO, RELATO_HILO } from './textosLanding';
import css from './landing.module.css';

/** Cómo trabaja: tres pasos y el hilo corto del caso de demostración; cada mensaje llega al entrar en pantalla. */
export function SeccionComo() {
  return (
    <Seccion id="como" etiqueta="titulo-como" className={css.como}>
      <div className={css.comoTexto}>
        <EncabezadoSeccion
          id="titulo-como"
          rotulo="Cómo trabaja"
          titulo={
            <>
              Tú sigues con tu día. <em>Ellos</em> avanzan.
            </>
          }
        />
        <ol className={css.pasos} data-revela>
          {PASOS_COMO.map(({ titulo, texto }, i) => (
            <li key={titulo}>
              <span aria-hidden className={css.pasoNumero}>
                {i + 1}
              </span>
              <p>
                <b>{titulo}</b> {texto}
              </p>
            </li>
          ))}
        </ol>
        <p>
          <Link href="/guia" className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">
            Ver cómo funciona, paso a paso
          </Link>
        </p>
      </div>

      <div className={css.hilo}>
        <p className={css.hiloCabeza}>
          <b>Pantalla de 55&quot; · Coppel</b>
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
              <span className={css.disco} style={{ '--tinte': colorPersonaje(agente).tinte } as CSSProperties}>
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
    </Seccion>
  );
}
