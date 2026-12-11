import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { CAMINOS, type CaminoId } from './textosLanding';
import css from './landing.module.css';

type Props = { caminos: readonly CaminoId[] };

/** S2 · Una puerta, varios caminos: lista editorial, una fila por camino encendido (direccion.md §11.3). */
export function SeccionCaminos({ caminos }: Props) {
  const visibles = CAMINOS.filter(c => caminos.includes(c.id));
  return (
    <Seccion id="caminos" etiqueta="titulo-caminos">
      <EncabezadoSeccion id="titulo-caminos" titulo="Una foto. El camino lo decide ella.">
        No eliges un formulario: leemos la foto y de ahí sale qué carta escribir.
      </EncabezadoSeccion>
      <ol className={css.caminos}>
        {visibles.map(({ id, titulo, caso }, i) => (
          <li key={id} className={css.camino}>
            <span aria-hidden className={css.numero}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className={css.h3}>{titulo}</h3>
            <p className={css.casoCamino}>{caso}</p>
            <picture className={css.objeto}>
              <source srcSet={`/marca/camino-${id}.avif`} type="image/avif" />
              {/* Objeto de papel que acompaña la fila; no es el protagonista. */}
              <img src={`/marca/camino-${id}.webp`} alt="" width={120} height={90} loading="lazy" decoding="async" />
            </picture>
          </li>
        ))}
      </ol>
    </Seccion>
  );
}
