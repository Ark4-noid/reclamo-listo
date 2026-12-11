// Cómo se llama el trámite ante la autoridad. México: «queja» ante Profeco. Chile: «reclamo» ante el SERNAC.
// Nunca decimos que lo presentamos nosotros: dejamos el texto y los pasos, y lo presenta la persona.
import type { Escalamiento } from '@/contracts';

type Organismo = Escalamiento['organismo'];

type Tramite = {
  /** «tu queja ante Profeco» */
  tuTramite: string;
  /** «Sigamos: tu queja ante Profeco está lista» */
  titulo: string;
  /** «Tu queja ante Profeco, ya escrita. La presentas tú.» */
  yaEscrito: string;
  /** «El texto de tu queja» */
  etiquetaTexto: string;
};

export const TRAMITE: Readonly<Record<Organismo, Tramite>> = {
  CONDUSEF: {
    tuTramite: 'tu reclamación ante la CONDUSEF',
    titulo: 'Sigamos: tu reclamación ante la CONDUSEF está lista',
    yaEscrito: 'Tu reclamación ante la CONDUSEF, ya escrita. La presentas tú.',
    etiquetaTexto: 'El texto de tu reclamación',
  },
  PROFECO: {
    tuTramite: 'tu queja ante Profeco',
    titulo: 'Sigamos: tu queja ante Profeco está lista',
    yaEscrito: 'Tu queja ante Profeco, ya escrita. La presentas tú.',
    etiquetaTexto: 'El texto de tu queja',
  },
  SERNAC: {
    tuTramite: 'tu reclamo ante el SERNAC',
    titulo: 'Sigamos: tu reclamo ante el SERNAC está listo',
    yaEscrito: 'Tu reclamo ante el SERNAC, ya escrito. Lo presentas tú.',
    etiquetaTexto: 'El texto de tu reclamo',
  },
};

/** La bajada de la pantalla: qué hace la autoridad y quién presenta (siempre la persona). */
export function bajadaEscalamiento(escalamiento: Pick<Escalamiento, 'via'>, tienda: string): string {
  switch (escalamiento.via) {
    case 'condusef_portal':
      return 'Presenta tu reclamación en el portal de la CONDUSEF. Nosotros te dejamos el texto y los pasos; la presentas tú.';
    case 'concilianet':
      return 'Profeco cita a la empresa a conciliar en línea. Es gratis. La presentas tú desde tu cuenta de Concilianet; nosotros te dejamos todo escrito.';
    case 'telefono_consumidor':
      return `No encontramos a ${tienda} en la lista de Concilianet. Llama al Teléfono del Consumidor (55 5568 8722) y ten este texto a mano: la queja la presentas tú.`;
    case 'sernac_portal':
      return 'El SERNAC le pide una respuesta a la empresa. Es gratis. Lo presentas tú con tu ClaveÚnica; nosotros te dejamos todo escrito.';
  }
}
