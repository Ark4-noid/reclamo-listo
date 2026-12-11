import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { NOTA_LIMITES, NUNCA } from './textosLanding';
import css from './landing.module.css';

/** S7 · Lo que nunca hacemos. */
export function SeccionLimites() {
  return (
    <Seccion id="limites" etiqueta="titulo-limites">
      <EncabezadoSeccion id="titulo-limites" titulo="Lo que nunca hacemos." />
      <ul className={css.nunca}>
        {NUNCA.map(t => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p className={css.pie}>{NOTA_LIMITES}</p>
    </Seccion>
  );
}
