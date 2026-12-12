import Link from 'next/link';
import { SeccionGuia } from './SeccionGuia';

type Props = { recuperarPorCorreo: boolean };

const ENLACE = 'font-bold text-text underline underline-offset-4';

export function SeccionMisCasosGuia({ recuperarPorCorreo }: Props) {
  return (
    <SeccionGuia id="mis-casos">
      <p>
        En{' '}
        <Link href="/mis-casos" className={ENLACE}>
          Mis casos
        </Link>{' '}
        está la lista de lo que has hecho, ordenada en «Te toca a ti», «En curso» y «Cerrados». No hay cuenta: la lista se
        guarda en este navegador, y cada caso tiene su propio enlace.
      </p>
      {recuperarPorCorreo && (
        <>
          <h3 className="pt-2 text-2xl">Recuperar por correo</h3>
          <p>
            Si cambiaste de teléfono o borraste los datos del navegador, escribe en «Recuperar por correo» la dirección con
            la que firmaste. Si hay casos con ese correo, te mandamos sus enlaces. En esta demostración ese mensaje solo
            llega a las direcciones del buzón de prueba.
          </p>
        </>
      )}
      <h3 className="pt-2 text-2xl">Quitar del dispositivo</h3>
      <p>
        «Quitar casos de este dispositivo» vacía la lista de este navegador, después de pedirte confirmación. No borra los
        casos del servidor: con su enlace se pueden volver a abrir hasta que venzan y se borren solos.
      </p>
      <p>
        El enlace de un caso es su llave: quien lo tenga puede ver el caso. Compártelo solo con quien quieras que lo vea.
      </p>
    </SeccionGuia>
  );
}
