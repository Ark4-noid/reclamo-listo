// Normas de la función 3, cobros indebidos o duplicados (docs/spec/v2/08-cobros-indebidos.md §3).
// Solo datos: `detectar_anomalias` lo agrega el corte C9 en este mismo archivo.
// Cotejadas con el texto oficial el 11-12-2026 (docs/spec/v2/L0-verificacion.md).
import {
  FUENTE_LTOSF, VERIFICADO_L0, leyChile, type NormaVerificada,
} from './norma-verificada';

const LTOSF = 'Ley para la Transparencia y Ordenamiento de los Servicios Financieros';
const VERSION_LTOSF = 'Texto vigente, última reforma de la ley DOF 14-11-2025; art. 23 reformado por última vez DOF 10-01-2014';
const LEY_20009 = 'Ley N.º 20.009';
const VERSION_20009 = 'Última versión desde 30-05-2024 (Ley 21.673)';
const L20009 = 236736;

function ltosf(datos: Pick<NormaVerificada, 'id' | 'articulo' | 'resumen' | 'cuandoUsar' | 'citaTextual'>): NormaVerificada {
  return {
    pais: 'MX', ley: LTOSF, cita: `${datos.articulo} de la ${LTOSF}`,
    version: VERSION_LTOSF, fuenteUrl: FUENTE_LTOSF, verificadoEl: VERIFICADO_L0, ...datos,
  };
}

function ley20009(
  datos: Pick<NormaVerificada, 'id' | 'articulo' | 'resumen' | 'cuandoUsar' | 'citaTextual' | 'salvedades'>,
  idParte: number,
): NormaVerificada {
  return {
    pais: 'CL', ley: LEY_20009, cita: `${datos.articulo} de la ${LEY_20009}`,
    version: VERSION_20009, fuenteUrl: leyChile(L20009, idParte), verificadoEl: VERIFICADO_L0, ...datos,
  };
}

export const NORMAS_COBROS: readonly NormaVerificada[] = [
  ltosf({
    id: 'mx-ltosf23-plazo',
    articulo: 'artículo 23, fracción I',
    resumen:
      'Si el cliente no está de acuerdo con un movimiento de su estado de cuenta, puede pedir la aclaración dentro ' +
      'de noventa días naturales desde la fecha de corte o desde la operación, por escrito, correo electrónico u otro ' +
      'medio que compruebe su recepción. En los cargos que determine la Condusef, mientras se resuelve puede no pagar ' +
      'la cantidad en aclaración ni otra relacionada.',
    cuandoUsar: 'Solicitud de aclaración al banco por un cargo que la persona no reconoce (México).',
    citaTextual:
      'podrá presentar una solicitud de aclaración dentro del plazo de noventa días naturales contados a partir de ' +
      'la fecha de corte',
  }),
  ltosf({
    id: 'mx-ltosf23-dictamen',
    articulo: 'artículo 23, fracción II',
    resumen:
      'Recibida la solicitud, la institución tiene un máximo de cuarenta y cinco días para entregar su dictamen por ' +
      'escrito, con copia de la evidencia y un informe que responda todos los hechos. Si la operación fue en el ' +
      'extranjero, el plazo es de hasta ciento ochenta días naturales.',
    cuandoUsar: 'Plazo de respuesta del banco; junto a la fracción I.',
    citaTextual: 'la institución tendrá un plazo máximo de cuarenta y cinco días para entregar al Cliente el dictamen',
  }),
  ltosf({
    id: 'mx-ltosf23-buro',
    articulo: 'artículo 23, fracción V',
    resumen:
      'Mientras la aclaración no quede resuelta, la institución no puede reportar como vencidas las cantidades en ' +
      'aclaración a las sociedades de información crediticia.',
    cuandoUsar: 'Apoyo de la solicitud de aclaración; junto a la fracción I.',
    citaTextual: 'la institución no podrá reportar como vencidas las cantidades sujetas a dicha aclaración',
  }),
  ley20009({
    id: 'cl-ley20009-aviso',
    articulo: 'artículo 4',
    resumen:
      'Tras avisar al emisor, el usuario tiene treinta días hábiles para reclamar las operaciones que no autorizó. ' +
      'El reclamo puede incluir operaciones de los sesenta días corridos anteriores al aviso. Corresponde al emisor ' +
      'probar que la operación fue autorizada.',
    cuandoUsar: 'Operación no reconocida con tarjeta o transferencia electrónica (Chile), después del aviso y bloqueo.',
    citaTextual:
      'El reclamo podrá incluir operaciones realizadas en los sesenta días corridos anteriores a la fecha del aviso',
    salvedades: [
      'El aviso no tiene plazo en días: se da «tan pronto» el usuario sabe de las operaciones no autorizadas (art. 4).',
      'Los días hábiles son bancarios: sin sábados, domingos ni festivos (art. 1).',
    ],
  }, 10124283),
  ley20009({
    id: 'cl-ley20009-respaldo',
    articulo: 'artículo 4',
    resumen:
      'El emisor puede pedir una declaración jurada simple. Para la restitución, el usuario debe denunciar el hecho ' +
      'ante el Ministerio Público, Carabineros, la PDI o un tribunal con competencia criminal y entregar el respaldo ' +
      'al emisor antes de que venza el plazo de restitución. Si lo entrega después, el emisor retiene los fondos hasta ' +
      'recibirlo y desde ahí tiene veinticuatro horas para restituir. Si pasan treinta días corridos desde el reclamo ' +
      'sin respaldo, se entiende que se retracta.',
    cuandoUsar: 'Pasos que debe dar la persona tras reclamar una operación no reconocida (Chile).',
    citaTextual:
      'Si transcurridos treinta días corridos desde el reclamo del usuario este no hubiere presentado respaldo',
    salvedades: [
      'Respaldo a tiempo (antes del vencimiento del plazo de restitución del art. 5): corre ese plazo.',
      'Respaldo tardío: el emisor retiene los fondos y tiene veinticuatro horas desde que lo recibe.',
      'Sin respaldo durante treinta días corridos desde el reclamo: se entiende que se retracta y no hay restitución.',
    ],
  }, 10124283),
  ley20009({
    id: 'cl-ley20009-restitucion',
    articulo: 'artículos 5 y 5 bis',
    resumen:
      'Hasta el umbral que fija el reglamento vigente (la ley lo acota entre 15 y 35 UF), el emisor debe cancelar los ' +
      'cargos o restituir los fondos dentro de diez días hábiles desde el reclamo o desde que se produjo el daño ' +
      'patrimonial; quince si fueron avances en efectivo o giros en cajeros. Sobre el umbral, tiene siete días ' +
      'adicionales para restituir el resto o ejercer acciones ante el juez de policía local. Con antecedentes ' +
      'suficientes de dolo o culpa grave del usuario, el emisor puede suspender la restitución de cualquier monto, ' +
      'con autorización del juez.',
    cuandoUsar:
      'Plazo de restitución del emisor (Chile). Se presenta como el plazo que la ley fija, salvo suspensión del ' +
      'art. 5 bis. Se cita «el monto que fija el reglamento vigente», nunca una cifra en UF (se revisa cada año).',
    citaTextual:
      'el emisor podrá suspender la cancelación de cargos y/o la restitución de los fondos, cualquiera sea el monto reclamado',
    salvedades: [
      'Art. 5 bis: con antecedentes suficientes de dolo o culpa grave, el emisor puede suspender la restitución de ' +
        'cualquier monto; informa la suspensión en el mismo plazo y debe pedir autorización al juez de policía local ' +
        'dentro de tres días hábiles.',
      'Sobre el umbral no hay devolución prometida en plazo fijo: en los siete días adicionales el emisor restituye o ' +
        'demanda, si tiene antecedentes de dolo o culpa grave (art. 5).',
      'El plazo corre desde el reclamo o desde que se produjo el daño patrimonial (art. 5).',
      'Requiere el respaldo de la denuncia (art. 4): ver cl-ley20009-respaldo.',
    ],
  }, 10124285),
];
