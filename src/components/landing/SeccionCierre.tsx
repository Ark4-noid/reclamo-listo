import { Personaje } from '../marca/Personaje';
import { BotonSubirFoto } from './BotonSubirFoto';
import { EQUIPO } from './textosLanding';
import css from './landing.module.css';

/** Cierre: bloque oscuro con los siete personajes asomados y un solo botón de vuelta a la entrada. */
export function SeccionCierre() {
  return (
    <section aria-labelledby="titulo-cierre" className={css.cierreCaja}>
      {/* Grano de papel: solo aquí, detrás de los personajes, donde no hay texto (ficha 83). */}
      <div aria-hidden className={css.grano} />
      <div aria-hidden className={css.asomados}>
        {EQUIPO.map(({ agente }) => (
          <Personaje key={agente} agente={agente} tam={88} />
        ))}
      </div>
      <div className={css.cierre}>
        <h2 id="titulo-cierre" className={css.h2Cierre}>
          Tu reclamo, <em>listo</em> hoy.
        </h2>
        <p className={css.bajadaCierre}>Sube tu ticket. No se envía nada sin que tú lo apruebes.</p>
        <BotonSubirFoto />
      </div>
    </section>
  );
}
