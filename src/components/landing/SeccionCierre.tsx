import { BotonSubirFoto } from './BotonSubirFoto';
import { Seccion } from './Seccion';
import css from './landing.module.css';

/** S9 · Cierre: sin luz ni efectos (direccion.md §11.1), un solo botón de vuelta a la entrada. */
export function SeccionCierre() {
  return (
    <Seccion etiqueta="titulo-cierre" className={css.cierre}>
      <h2 id="titulo-cierre" className={css.h2Cierre}>
        Revisa la carta antes de decidir.
      </h2>
      <p className={css.bajadaCierre}>Sube tu ticket. No se envía nada sin que tú lo apruebes.</p>
      <BotonSubirFoto />
    </Seccion>
  );
}
