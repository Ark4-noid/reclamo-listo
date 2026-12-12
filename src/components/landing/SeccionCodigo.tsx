import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import css from './landing.module.css';

// Salida real de `calcular_plazos` para el caso de demostración (compra 21-11, recepción 23-11):
// «Reclamar si falla» (LFPC art. 93) vence el 2027-01-23 y está vigente
// (tests/interfaz/pantallasCaso.test.ts y tests/e2e-plazos/plazos.spec.ts).
const CODIGO = `calcular_plazos(
  compra: 2026-11-21,
  entrega: 2026-11-23
)
→ reclamar si falla: vigente
→ hasta: 2027-01-23     LFPC art. 93`;

/** S4 · La diferencia: la IA escribe, las cuentas las hace código. */
export function SeccionCodigo() {
  return (
    <Seccion id="codigo" etiqueta="titulo-codigo">
      <EncabezadoSeccion id="titulo-codigo" titulo="La IA escribe. Las cuentas las hace código.">
        Los plazos, los montos y los artículos salen de código comprobado contra la ley publicada. Si una cifra de la carta no
        coincide, el Revisor la devuelve antes de que la veas.
      </EncabezadoSeccion>
      <div className={css.diferencia}>
        {/* Fragmento de la carta del caso de demostración (src/fakes/casoEjemplo.ts). */}
        <figure className={css.figura}>
          <div aria-hidden data-theme="light" className={`rl-paper ${css.trozoCarta}`}>
            <p className={css.cartaAsunto}>Reclamo por pantalla LED 55&quot; 4K Vista V55U</p>
            <p className={css.serif}>
              El <span className={css.cifra}>7 de diciembre de 2026</span> la pantalla dejó de encender y desde entonces no ha sido
              posible usarla.
            </p>
            <p className={css.serif}>Por lo anterior, solicito el cambio del producto por uno nuevo.</p>
          </div>
          <figcaption className={css.pie}>Lo que escribe el Redactor.</figcaption>
        </figure>
        <figure className={css.figura}>
          <pre className={css.codigo}>{CODIGO}</pre>
          <figcaption className={css.pie}>Lo que calcula el código, para el mismo caso.</figcaption>
        </figure>
      </div>
    </Seccion>
  );
}
