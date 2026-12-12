import type { ConfigEntrada } from '../entrada/motorEntrada';
import { filasCarrusel } from './textosLanding';
import css from './landing.module.css';

/** Copias de cada fila para que la cinta no deje huecos en pantallas anchas. La primera es la que se lee. */
const COPIAS = 6;

/**
 * Cinta continua de cosas que la gente reclama: dos filas que se deslizan lento en sentidos opuestos. Se detiene
 * al pasar el puntero o al enfocar; con movimiento reducido queda quieta y sin copias. Solo `transform`.
 */
export function CarruselReclamos({ config }: { config: ConfigEntrada }) {
  return (
    <section aria-labelledby="titulo-carrusel" className={css.carrusel}>
      <h2 id="titulo-carrusel" className={css.carruselTitulo} data-revela>
        Esto también <em>se reclama</em>
      </h2>
      {filasCarrusel(config).map((fila, n) => (
        <div key={fila[0]} className={css.cinta} data-sentido={n % 2 ? 'derecha' : 'izquierda'}>
          <div className={css.cintaPista}>
            {Array.from({ length: COPIAS }, (_, copia) => (
              <ul key={copia} className={css.cintaGrupo} aria-hidden={copia > 0 || undefined}>
                {fila.map(texto => (
                  <li key={texto} className={css.motivo}>
                    {texto}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
