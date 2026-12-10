// Caso de ejemplo de México (docs/spec/01-guion-demo.md). Es lo que produce el orquestador falso
// y el resultado esperado del orquestador real sobre los fixtures de demo/mx.
import type {
  AnalisisDerecho, Boleta, CanalReclamo, Carta, Caso, Escalamiento, Fecha, Hechos,
  NormaVista, Persona, Relato, RevisionCarta,
} from '@/contracts';
import { diasEntre, fechaLarga, montoConMoneda } from '@/lib/fechas';

/** Día de grabación del video. Con esta fecha quedan 42 días de plazo. */
export const HOY_DEMO: Fecha = '2026-12-12';

export const PERSONA_EJEMPLO: Persona = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

export const RELATO_EJEMPLO =
  'Hola. El 21 de noviembre compré una pantalla de 55 pulgadas en Coppel, me costó 8,999 pesos. ' +
  'Me llegó el 23 y a las dos semanas dejó de encender. Quiero que me la cambien por una nueva.';

const FUENTE_LFPC = 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf';
const LFPC = 'Ley Federal de Protección al Consumidor';

export const NORMAS_EJEMPLO: NormaVista[] = [
  {
    id: 'mx-art82',
    cita: `artículo 82 de la ${LFPC}`,
    resumen: 'Si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, el consumidor puede optar por la restitución del bien o de lo pagado, la rescisión o la reducción del precio.',
    fuenteUrl: FUENTE_LFPC,
  },
  {
    id: 'mx-art92',
    cita: `artículo 92 de la ${LFPC}`,
    resumen: 'El consumidor tiene derecho a la reposición del producto o a la devolución de lo pagado cuando el bien no corresponde a la calidad, marca o especificaciones ofrecidas.',
    fuenteUrl: FUENTE_LFPC,
  },
  {
    id: 'mx-art93',
    cita: `artículo 93 de la ${LFPC}`,
    resumen: 'La reclamación del artículo 92 puede presentarse al vendedor, al fabricante o al importador dentro de los dos meses siguientes a la recepción del producto. El proveedor debe atenderla en un plazo de quince días.',
    fuenteUrl: FUENTE_LFPC,
  },
];

export const RELATO: Relato = {
  transcripcion: RELATO_EJEMPLO,
  resumen: 'Compró una pantalla de 55 pulgadas en Coppel el 21 de noviembre. La recibió el 23 y dos semanas después dejó de encender. Pide el cambio por una nueva.',
  producto: 'Pantalla de 55 pulgadas',
  problema: 'no_funciona',
  problemaDetalle: 'La pantalla dejó de encender dos semanas después de recibirla.',
  fechaCompraDicha: '2026-11-21',
  fechaRecepcionDicha: '2026-11-23',
  fechaFallaDicha: '2026-12-07',
  peticion: 'cambio',
  gestionesPrevias: null,
  ofrecidoConGarantia: null,
};

export const BOLETA: Boleta = {
  legible: true,
  tienda: 'Coppel',
  razonSocial: null,
  fechaCompra: '2026-11-21',
  fechaEntrega: '2026-11-23',
  folio: '0045127',
  moneda: 'MXN',
  total: 8999,
  items: [{ descripcion: 'PANTALLA LED 55" 4K SMART VISTA V55U', precio: 8999 }],
  mencionaGarantia: false,
  paisDetectado: 'MX',
  confianza: 'alta',
  observaciones: null,
};

export const HECHOS: Hechos = {
  pais: 'MX',
  tienda: 'Coppel',
  producto: 'Pantalla LED 55" 4K Smart Vista V55U',
  precio: 8999,
  moneda: 'MXN',
  fechaCompra: '2026-11-21',
  fechaRecepcion: '2026-11-23',
  fechaRecepcionSupuesta: false,
  fechaFalla: '2026-12-07',
  folio: '0045127',
  problema: 'no_funciona',
  problemaDetalle: 'La pantalla dejó de encender dos semanas después de recibirla.',
  peticion: 'cambio',
  gestionesPrevias: null,
  ofrecidoConGarantia: null,
  discrepancias: [],
};

export const FECHA_LIMITE: Fecha = '2027-01-23';

export function derechoEjemplo(hoy: Fecha = HOY_DEMO): AnalisisDerecho {
  return {
    escenario: 'dentro_de_plazo',
    motivoFueraDeAlcance: null,
    normaPrincipal: 'mx-art82',
    normasApoyo: ['mx-art92', 'mx-art93'],
    fechaLimite: FECHA_LIMITE,
    diasRestantes: diasEntre(hoy, FECHA_LIMITE),
    opciones: ['cambio', 'devolucion_dinero'],
    peticionRecomendada: 'cambio',
    explicacionSimple: 'Estás dentro de los dos meses que da la ley para pedir cambio o devolución directamente. Puedes pedir que te cambien la pantalla por una nueva.',
    advertencias: [],
    origen: 'agente',
  };
}

export const CANAL: CanalReclamo = {
  tipo: 'correo',
  correo: 'atencion@coppel.com',
  urlFormulario: null,
  nombreCanal: 'Atención a clientes Coppel',
  fuenteUrl: 'https://centrodeayuda.coppel.com/s/',
  fuenteTitulo: 'Centro de ayuda Coppel',
  verificado: true,
  origen: 'busqueda',
  descartados: [],
  notas: null,
};

export const CARTA: Carta = {
  asunto: 'Reclamo por pantalla LED 55" 4K Vista V55U',
  destinatario: 'Atención a clientes Coppel',
  bloqueCompra:
    `El ${fechaLarga(HECHOS.fechaCompra)} compré en Coppel una ${HECHOS.producto} por ${montoConMoneda(8999, 'MXN')}, ` +
    `según el ticket con folio 0045127. El producto me fue entregado el ${fechaLarga(HECHOS.fechaRecepcion)}.`,
  parrafoFalla: `El ${fechaLarga('2026-12-07')} la pantalla dejó de encender y desde entonces no ha sido posible usarla.`,
  bloqueLey:
    `El artículo 82 de la ${LFPC} dispone que, si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, ` +
    'el consumidor puede optar por la restitución del bien o de lo pagado. ' +
    'El artículo 92 de la misma ley establece el derecho a la reposición del producto o a la devolución de lo pagado. ' +
    'El artículo 93 dispone que esta reclamación puede presentarse al vendedor dentro de los dos meses siguientes a la recepción del producto ' +
    'y que el proveedor debe atenderla en un plazo de quince días.',
  parrafoPeticion: 'Por lo anterior, solicito el cambio del producto por uno nuevo.',
  plazoRespuestaDiasHabiles: 5,
  normasCitadas: ['mx-art82', 'mx-art92', 'mx-art93'],
  version: 1,
  fecha: HOY_DEMO,
  origen: 'redactor',
};

export const REVISION: RevisionCarta = { aprobada: true, problemas: [], indicaciones: null };

export function escalamientoEjemplo(nombre: string = PERSONA_EJEMPLO.nombre, hoy: Fecha = HOY_DEMO): Escalamiento {
  return {
    organismo: 'PROFECO',
    via: 'concilianet',
    portalNombre: 'Concilianet',
    portalUrl: 'https://concilianet.profeco.gob.mx/Concilianet/inicio.jsp',
    texto: [
      `Mi nombre es ${nombre}. Presento una queja contra Coppel.`,
      `El ${fechaLarga(HECHOS.fechaCompra)} compré una ${HECHOS.producto} por ${montoConMoneda(8999, 'MXN')} (ticket con folio 0045127). ` +
        `La recibí el ${fechaLarga(HECHOS.fechaRecepcion)}. El ${fechaLarga('2026-12-07')} dejó de encender.`,
      `El ${fechaLarga(hoy)} envié un reclamo por escrito a la empresa y no he recibido respuesta.`,
      `Con base en los artículos 82, 92 y 93 de la ${LFPC}, solicito el cambio del producto por uno nuevo.`,
      'Mi domicilio: [TU DOMICILIO]',
    ].join('\n\n'),
    documentos: ['Identificación oficial', 'Ticket de compra', 'Carta de reclamo en PDF (reclamo.pdf)', 'Póliza de garantía, si la tienes'],
    pasos: [
      'Entra a Concilianet y crea tu cuenta.',
      'Elige la empresa.',
      'Pega el texto que te dejamos listo y completa tu domicilio.',
      'Adjunta tu identificación, el ticket y la carta en PDF.',
      'Envía. Profeco te cita a una audiencia en línea.',
    ],
  };
}

/** Todo lo que la corrida deja en el caso al terminar bien. */
export function resultadoEjemplo(nombre: string = PERSONA_EJEMPLO.nombre, hoy: Fecha = HOY_DEMO) {
  return {
    relato: RELATO,
    boleta: BOLETA,
    hechos: HECHOS,
    derecho: derechoEjemplo(hoy),
    normas: NORMAS_EJEMPLO,
    canal: CANAL,
    carta: { ...CARTA, fecha: hoy },
    revision: REVISION,
    escalamiento: escalamientoEjemplo(nombre, hoy),
  } satisfies Partial<Caso>;
}

/** Caso completo en `listo_para_aprobar`, con valores fijos. Sirve para pruebas y para la interfaz. */
export function casoEjemplo(cambios: Partial<Caso> = {}): Caso {
  return {
    id: 'caso_ejemplo_mx_000001',
    creadoEn: '2026-12-12T15:00:00.000Z',
    actualizadoEn: '2026-12-12T15:01:10.000Z',
    estado: 'listo_para_aprobar',
    runId: 'run_ejemplo',
    corridas: 1,
    pais: 'MX',
    persona: PERSONA_EJEMPLO,
    relatoEscrito: RELATO_EJEMPLO,
    tieneAudio: false,
    ...resultadoEjemplo(),
    envio: null,
    seguimiento: null,
    error: null,
    ...cambios,
  };
}

/** El mismo caso ya enviado, con el recordatorio del 18 de diciembre. */
export function casoEjemploEnviado(cambios: Partial<Caso> = {}): Caso {
  return casoEjemplo({
    estado: 'enviado',
    actualizadoEn: '2026-12-12T15:02:00.000Z',
    envio: {
      modo: 'demo',
      cartaVersion: 1,
      para: 'buzon-demo@reclamolisto.test',
      asunto: CARTA.asunto,
      canalMostrado: 'atencion@coppel.com',
      copiaALaPersona: true,
      pdfSha256: '0'.repeat(64),
      correo: { estado: 'hecho', clave: 'correo:caso_ejemplo_mx_000001:v1', idProveedor: 'falso_1', en: '2026-12-12T15:02:00.000Z' },
      enviadoEn: '2026-12-12T15:02:00.000Z',
    },
    seguimiento: {
      programadoPara: '2026-12-18T15:02:00.000Z',
      aviso: { estado: 'hecho', clave: 'aviso:caso_ejemplo_mx_000001', idProveedor: 'falso_2', en: '2026-12-12T15:02:00.000Z' },
      respuesta: 'pendiente',
      respondidoEn: null,
    },
    ...cambios,
  });
}
