// Siguiente paso si no responden. Lo presenta la persona: dejamos el texto y los pasos listos.
// Vía comercio: queja ante Profeco. Vía banco: queja ante la Condusef (nunca Profeco).
import { ErrorReclamo, type Caso, type Escalamiento, type Fecha, type RespuestaEmpresa } from '@/contracts';
import { LFPC, PROFECO } from '@/legal';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { conRespuestaEmpresa } from '../fraseRespuesta';
import { bloqueFilas } from './carta';

export const CONDUSEF = {
  organismo: 'CONDUSEF' as const,
  via: 'condusef_portal' as const,
  portalNombre: 'Condusef',
  portalUrl: 'https://www.condusef.gob.mx',
  pasos: [
    'Primero presenta tu solicitud de aclaración al banco por un medio que deje constancia de que la recibió, y guarda el acuse.',
    'Si el banco no responde o no estás de acuerdo con su dictamen, puedes presentar una queja ante la Condusef.',
    'La queja la presentas tú: usa el texto que te dejamos listo y completa tu domicilio.',
    'Ten a la mano tu identificación, tu estado de cuenta (tapa el número de cuenta y el saldo) y el acuse de tu solicitud.',
  ],
  documentos: [
    'Identificación oficial',
    'Estado de cuenta con el cargo (tapa el número de cuenta y el saldo)',
    'Acuse de tu solicitud de aclaración',
    'Solicitud de aclaración en PDF (reclamo.pdf)',
  ],
} as const;

const DOCUMENTOS_COMERCIO = [
  'Identificación oficial',
  'Estado de cuenta con el cargo (tapa el número de cuenta y el saldo)',
  'Carta de reclamo en PDF (reclamo.pdf)',
];

/** Marcador que la persona completa: la fecha real en que presentó su solicitud al banco. */
export const FECHA_PRESENTACION = '[FECHA EN QUE PRESENTASTE TU SOLICITUD]';

export function escalamientoCobro(caso: Caso, hoy: Fecha, respuesta?: RespuestaEmpresa): Escalamiento {
  const cobro = caso.cobro;
  if (!cobro) throw new ErrorReclamo('ESTADO_INVALIDO');
  const nombre = (caso.persona?.nombre ?? '[Tu nombre]').trim();
  const total = montoConMoneda(cobro.montoReclamado, 'MXN');
  const comercio = cobro.movimientos.find(m => cobro.senalados.includes(m.n))?.comercio ?? 'el comercio';
  if (cobro.via === 'banco') {
    const texto = [
      `Mi nombre es ${nombre}. Presento una queja contra el banco emisor de mi tarjeta.`,
      bloqueFilas(cobro),
      // La app no presenta la solicitud ni sabe cuándo la presentó la persona: la fecha queda como marcador.
      `El ${FECHA_PRESENTACION} presenté a mi banco una solicitud de aclaración por ${total} y no he recibido una respuesta satisfactoria.`,
      'Con base en el artículo 23 de la Ley para la Transparencia y Ordenamiento de los Servicios Financieros, solicito que se revise mi aclaración.',
      PROFECO.marcadorDomicilio,
    ].join('\n\n');
    return {
      organismo: CONDUSEF.organismo, via: CONDUSEF.via, portalNombre: CONDUSEF.portalNombre, portalUrl: CONDUSEF.portalUrl,
      texto, documentos: [...CONDUSEF.documentos], pasos: [...CONDUSEF.pasos],
    };
  }
  const texto = [
    `Mi nombre es ${nombre}. Presento una queja contra ${comercio}.`,
    bloqueFilas(cobro),
    conRespuestaEmpresa(`El ${fechaLarga(hoy)} envié una carta a la empresa pidiendo la devolución de ${total}`, respuesta),
    `Con base en el artículo 7 de la ${LFPC}, solicito la devolución de ${total}.`,
    PROFECO.marcadorDomicilio,
  ].join('\n\n');
  return {
    organismo: PROFECO.organismo,
    via: PROFECO.telefono.via,
    portalNombre: PROFECO.telefono.portalNombre,
    portalUrl: PROFECO.telefono.portalUrl,
    texto,
    documentos: [...DOCUMENTOS_COMERCIO],
    pasos: [
      'La queja ante Profeco la presentas tú; te dejamos el texto listo.',
      ...PROFECO.telefono.pasos.slice(0, 3),
      'Ten a la mano tu identificación, tu estado de cuenta y la carta en PDF.',
    ].slice(0, 6),
  };
}
