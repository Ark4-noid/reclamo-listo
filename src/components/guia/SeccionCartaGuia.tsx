import { ListaGuia } from './ListaGuia';
import { SeccionGuia } from './SeccionGuia';

export function SeccionCartaGuia() {
  return (
    <SeccionGuia id="carta">
      <p>Cuando el equipo termina, la pantalla dice «Tu carta está lista» y te toca a ti. Vas a ver:</p>
      <ListaGuia
        items={[
          <><b>El veredicto de Derechos:</b> si tienes derecho a reclamar, cuántos días te quedan y la norma, con su fuente.</>,
          <><b>Lo que entendimos:</b> los datos que salieron de tu foto y de tu relato, para que confirmes que están bien.</>,
          <><b>A dónde va:</b> el canal que encontró el Detective y el aviso de que, en esta demostración, el correo llega a un buzón de prueba.</>,
          <><b>La carta completa.</b> Puedes editar el texto antes de aprobar.</>,
        ]}
      />
      <h3 className="pt-2 text-2xl">PDF y firma</h3>
      <ListaGuia
        ordenada
        items={[
          'Si quieres, abre la carta en PDF para verla tal como va a salir. Puedes descargarla.',
          'Escribe tu nombre y tu correo. Con eso se firma la carta; no hay firma electrónica ni trazo a mano.',
          'Toca «Aprobar y enviar».',
        ]}
      />
      <p>
        Sin tu aprobación no sale nada. Y si tocas el botón dos veces, se envía un solo correo.
      </p>
    </SeccionGuia>
  );
}
