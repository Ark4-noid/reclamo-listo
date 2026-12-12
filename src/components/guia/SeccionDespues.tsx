import { ListaGuia } from './ListaGuia';
import { SeccionGuia } from './SeccionGuia';

export function SeccionDespues() {
  return (
    <SeccionGuia id="despues">
      <p>
        Al aprobar ves «Tu carta va en camino». Sale un solo correo con la carta en PDF, y la app guarda el enlace de tu
        caso para que vuelvas cuando quieras. En esta demostración ese correo llega a un buzón de prueba, no a la empresa.
      </p>
      <h3 className="pt-2 text-2xl">Seguimiento y recordatorio</h3>
      <p>
        Nosotros no leemos tu correo, así que no sabemos si te contestaron. Por eso, cuando llega la fecha del
        recordatorio, tu caso pasa a «Te toca a ti» y te pregunta si ya te respondieron. En esta demostración esa fecha
        está adelantada y la pregunta aparece a los pocos minutos. El recordatorio por correo solo llega a las direcciones
        del buzón de prueba; dentro de la app aparece siempre.
      </p>
      <ListaGuia
        items={[
          <><b>«Sí, se resolvió».</b> El caso se cierra como resuelto.</>,
          <><b>«No me han respondido».</b> Pasamos al siguiente paso.</>,
          <><b>«Me respondieron, pero no me sirve».</b> También pasamos al siguiente paso, y la queja dice que sí hubo respuesta.</>,
        ]}
      />
      <h3 className="pt-2 text-2xl">Escalamiento: la queja la presentas tú</h3>
      <p>
        El siguiente paso es acudir a la autoridad: Profeco si el problema es con un comercio, o la Condusef si es con un
        banco. Nosotros preparamos tu queja; quien la presenta eres tú. Te dejamos:
      </p>
      <ListaGuia
        items={[
          'El texto de la queja ya escrito, con un botón para copiarlo.',
          'Qué adjuntar, con la descarga de tu carta en PDF.',
          'Los pasos y el enlace al portal oficial que corresponde.',
        ]}
      />
    </SeccionGuia>
  );
}
