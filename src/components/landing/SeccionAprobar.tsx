import { Send } from 'lucide-react';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Revelar } from './Revelar';
import css from './landing.module.css';

/**
 * S5 · Tu aprobación: el otro lugar con luz Maíz (direccion.md §11.1) y la única pieza en 3D, la carta.
 * Todo el visual es una ilustración (`aria-hidden`): el «botón» es un `<span>`, no un `<button>`,
 * para no duplicar el «Aprobar y enviar» real de la app.
 */
export function SeccionAprobar() {
  return (
    <Revelar id="aprobar" etiqueta="titulo-aprobar">
      <EncabezadoSeccion id="titulo-aprobar" titulo="Tú decides una sola cosa.">
        Lees la carta, la ley con su fuente y a quién va. Si está bien, la apruebas y sale una vez. Si no, la cambias o no la
        envías.
      </EncabezadoSeccion>
      <div aria-hidden className={css.aprobacion}>
        <div data-theme="light" className={`rl-paper ${css.carta}`}>
          <p className={css.cartaCabeza}>
            <span>Caso de demostración</span>
            <span className={css.sello}>Revisada dato por dato</span>
          </p>
          <p className={css.cartaPara}>Para: Atención a clientes Coppel</p>
          <p className={css.cartaAsunto}>Reclamo por pantalla LED 55&quot; 4K Vista V55U</p>
          <p className={css.serif}>
            El 7 de diciembre de 2026 la pantalla dejó de encender y desde entonces no ha sido posible usarla.
          </p>
          <p className={css.ley}>
            <code>LFPC · arts. 92 y 93</code>
            <span>Ver la ley</span>
          </p>
          <p className={css.serif}>Por lo anterior, solicito el cambio del producto por uno nuevo.</p>
        </div>
        <div className={`rl-stage ${css.panelTurno}`}>
          <div aria-hidden className="rl-glow" />
          <div className={css.turno}>
            <p className={css.turnoTitulo}>Te toca a ti</p>
            <p className={css.turnoDato}>Sale una sola vez, al canal de atención a clientes que encontró el Detective.</p>
            <span className={css.botonAprobar}>
              <Send />
              Aprobar y enviar
            </span>
          </div>
        </div>
      </div>
    </Revelar>
  );
}
