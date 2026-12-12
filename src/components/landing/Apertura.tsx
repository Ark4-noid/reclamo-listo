import { ANCLAS } from './textosLanding';
import css from './landing.module.css';

/**
 * Abre la landing bajo la entrada: la fila de anclas (enlaces, no una segunda barra fija) y el manifiesto,
 * fijo y legible desde el primer momento (ficha 76 del mapeo).
 */
export function Apertura() {
  return (
    <div className={css.apertura}>
      <nav aria-label="Secciones de esta página" className={css.anclas}>
        {ANCLAS.map(({ href, texto }) => (
          <a key={href} href={href}>
            {texto}
          </a>
        ))}
      </nav>
      <p className={css.manifiesto}>
        No es un chat donde tú haces todo el trabajo. Es un <em className="rl-em">equipo</em> que conoce tus derechos, revisa
        cada dato y escribe por ti. Tú decides, ellos se encargan.
      </p>
    </div>
  );
}
