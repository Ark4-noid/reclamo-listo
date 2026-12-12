import Link from 'next/link';
import { NUNCA } from '../landing/textosLanding';
import { ListaGuia } from './ListaGuia';
import { SeccionGuia } from './SeccionGuia';

export function SeccionPrivacidad() {
  return (
    <SeccionGuia id="privacidad">
      <h3 className="text-2xl">Modo demostración y buzón de prueba</h3>
      <p>
        Todos los correos de esta versión van a un buzón de prueba. Ninguna empresa, aerolínea ni banco recibe nada, aunque
        la pantalla muestre el canal oficial que encontró el Detective. Las copias, los recordatorios y los avisos por
        correo solo llegan a las direcciones de ese buzón.
      </p>
      <h3 className="pt-2 text-2xl">Lo que no hacemos</h3>
      <ListaGuia items={NUNCA} />
      <h3 className="pt-2 text-2xl">Tus datos</h3>
      <ListaGuia
        items={[
          'No pedimos CURP, RFC, domicilio, contraseñas ni datos de tu banco o de tus tarjetas.',
          'Tu caso (la foto, tu relato y la carta) se guarda 14 días y después se borra solo.',
          'La nota de voz se borra en cuanto se pasa a texto.',
          'Por ahora solo atendemos compras hechas en México.',
        ]}
      />
      <p>
        El detalle de qué se guarda y por cuánto tiempo está en{' '}
        <Link href="/privacidad" className="font-bold text-text underline underline-offset-4">
          Privacidad
        </Link>
        .
      </p>
    </SeccionGuia>
  );
}
