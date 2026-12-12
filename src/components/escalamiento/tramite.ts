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
    tuTramite: 'tu queja ante Condusef',
    titulo: 'Sigamos: tu queja ante Condusef está lista',
    yaEscrito: 'Tu queja ante Condusef, ya escrita. La presentas tú.',
    etiquetaTexto: 'El texto de tu queja',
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
      return 'Te dejamos el texto y los pasos; la presentas tú en el portal de Condusef.';
    case 'concilianet':
      return 'Es gratis y en línea. La presentas tú en Concilianet; te dejamos todo escrito.';
    case 'telefono_consumidor':
      return `${tienda} no está en la lista de Concilianet. Llama al Teléfono del Consumidor (55 5568 8722) con este texto a mano: la queja la presentas tú.`;
    case 'sernac_portal':
      return 'Es gratis. Lo presentas tú con tu ClaveÚnica; te dejamos todo escrito.';
  }
}
