import type { CSSProperties } from 'react';
import { Personaje, colorPersonaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { Resaltado } from './Resaltado';
import type { Pestana } from './textosLanding';
import css from './landing.module.css';

/** Vista previa estática de lo que entrega el equipo en un caso de ejemplo: quién habla y tres resultados. */
export function VistaPrevia({ pestana }: { pestana: Pestana }) {
  const { agente, filas } = pestana;
  return (
    <div className={css.vista}>
      <p className={css.vistaCabeza}>
        <span className={css.disco} style={{ '--tinte': colorPersonaje(agente).tinte } as CSSProperties}>
          <Personaje agente={agente} tam={36} />
        </span>
        <b>{AGENTES[agente].nombre}</b>
        <span className="rl-chip rl-chip--idle">Caso de ejemplo</span>
      </p>
      <dl className={css.vistaFilas}>
        {filas.map(({ rotulo, texto, hoja }) => (
          <div key={rotulo} className={hoja ? css.vistaHoja : css.vistaFila} data-vista-fila>
            <dt>{rotulo}</dt>
            <dd>
              <Resaltado texto={texto} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
