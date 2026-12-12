import { Personaje } from '../marca/Personaje';
import { BotonSubirFoto } from './BotonSubirFoto';
import { EQUIPO, NOTA_LIMITES } from './textosLanding';
import css from './landing.module.css';

/** Cierre: bloque oscuro con los siete personajes, que se asoman uno a uno, un solo botón de vuelta a la entrada y la línea de la demostración. */
export function SeccionCierre() {
  return (
    <section aria-labelledby="titulo-cierre" className={css.cierreCaja}>
      {/* Grano de papel: solo aquí, detrás de los personajes, donde no hay texto (ficha 83). */}
      <div aria-hidden className={css.grano} />
      <div aria-hidden className={css.asomados}>
        {EQUIPO.map(agente => (
          <span key={agente} data-asoma>
            <Personaje agente={agente} tam={88} />
          </span>
        ))}
      </div>
      <div className={css.cierre}>
        <h2 id="titulo-cierre" className={css.h2Cierre}>
          Tu reclamo, <em>listo</em> hoy.
        </h2>
        <p className={css.bajadaCierre}>Sube tu ticket. Nada se envía sin tu aprobación.</p>
        <BotonSubirFoto />
        <p className={css.notaCierre}>{NOTA_LIMITES}</p>
      </div>
    </section>
  );
}
