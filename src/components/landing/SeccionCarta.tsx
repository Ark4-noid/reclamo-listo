import type { CSSProperties } from 'react';
import { CircleCheck } from 'lucide-react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Resaltado } from './Resaltado';
import { Seccion } from './Seccion';
import { CARTA_DEMO, CHECKS_CARTA, NOTA_REVISOR } from './textosLanding';
import css from './landing.module.css';

/**
 * Lo que recibes: la carta de ejemplo en hoja blanca, derecha (decisión 5), con la nota del Revisor.
 * Sin selector de tono (decisión 8) y sin botón dibujado: el botón real está en la entrada y en el cierre.
 */
export function SeccionCarta() {
  return (
    <Seccion id="carta" etiqueta="titulo-carta" className={css.cartaCaja}>
      <div className={css.cartaTexto}>
        <EncabezadoSeccion
          id="titulo-carta"
          rotulo="Lo que recibes"
          titulo={
            <>
              Una carta que suena <em>a ti</em>.
            </>
          }
        >
          Con la ley que aplica y tus datos exactos. Lo resaltado lo comparó el equipo con tu ticket.
        </EncabezadoSeccion>
        <ul className={css.checks}>
          {CHECKS_CARTA.map(c => (
            <li key={c}>
              <CircleCheck aria-hidden />
              {c}
            </li>
          ))}
        </ul>
      </div>

      <figure className={css.cartaFigura}>
        <div data-theme="light" className={`rl-paper ${css.hoja}`}>
          <p className={css.hojaMeta}>
            <span>Para: Atención a clientes Coppel</span>
            <span>Caso de demostración</span>
          </p>
          {CARTA_DEMO.map(p => (
            <p key={p} className={css.serif}>
              <Resaltado texto={p} />
            </p>
          ))}
        </div>
        <figcaption className={css.notaRevisor}>
          <span className={css.disco} style={{ '--tinte': colorPersonaje('revisor').tinte } as CSSProperties}>
            <Personaje agente="revisor" tam={44} />
          </span>
          <span>
            <b>{AGENTES.revisor.nombre}</b>
            <span className={css.frase}>{NOTA_REVISOR}</span>
          </span>
        </figcaption>
      </figure>
    </Seccion>
  );
}
