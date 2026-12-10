// Base legal de México. Fuente: docs/spec/04-base-legal.md, sección 2.
// Texto vigente de la Ley Federal de Protección al Consumidor (Cámara de Diputados).
// Los resúmenes son paráfrasis fieles; el texto de cada norma lo pone el código, nunca un modelo.
import type { Norma } from '@/contracts';

export const LFPC = 'Ley Federal de Protección al Consumidor';
export const FUENTE_LFPC = 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf';
const VERIFICADO_EL = '2026-12-10';

function norma(
  datos: Pick<Norma, 'id' | 'articulo' | 'resumen' | 'escenarios' | 'cuandoUsar'> & { requiere?: Norma['requiere'] },
): Norma {
  return {
    pais: 'MX',
    ley: LFPC,
    cita: `${datos.articulo} de la ${LFPC}`,
    requiere: null,
    fuenteUrl: FUENTE_LFPC,
    verificadoEl: VERIFICADO_EL,
    ...datos,
  };
}

// Nota sobre los resúmenes: ninguno menciona un artículo que no sea el propio, salvo el 93,
// que nombra al 92 porque regula su reclamación y solo se cita junto a él. Así el validador de
// citas puede exigir que todo artículo escrito en la carta esté en la lista de normas citadas.
// Por eso los resúmenes del 82 y del 92 no nombran la bonificación del 92 TER: esa norma tiene su propia fila.
// Los resúmenes son breves a propósito: la carta completa tiene un tope de 250 palabras y debe caber,
// con los datos de la compra, en una página del PDF.
export const BASE_MX: readonly Norma[] = [
  norma({
    id: 'mx-art82',
    articulo: 'artículo 82',
    resumen:
      'Si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, ' +
      'el consumidor puede optar por la restitución del bien o de lo pagado, la rescisión o la reducción del precio.',
    escenarios: ['dentro_de_plazo', 'revisar_garantia'],
    cuandoUsar: 'Norma principal cuando el producto no funciona o tiene un defecto.',
  }),
  norma({
    id: 'mx-art92',
    articulo: 'artículo 92',
    resumen:
      'El consumidor tiene derecho a la reposición del producto o a la devolución de lo pagado ' +
      'cuando el bien no corresponde a la calidad, marca o especificaciones ofrecidas.',
    escenarios: ['dentro_de_plazo'],
    cuandoUsar: 'Junto al artículo 82, solo dentro de los dos meses siguientes a la recepción del producto.',
  }),
  norma({
    id: 'mx-art93',
    articulo: 'artículo 93',
    resumen:
      'La reclamación del artículo 92 puede presentarse al vendedor, al fabricante o al importador ' +
      'dentro de los dos meses siguientes a la recepción del producto. El proveedor debe atenderla en un plazo de quince días.',
    escenarios: ['dentro_de_plazo'],
    cuandoUsar: 'Plazo de la reclamación del artículo 92; solo junto a él. No regula las garantías ni el artículo 82.',
  }),
  norma({
    id: 'mx-art92ter',
    articulo: 'artículo 92 TER',
    resumen: 'La bonificación no puede ser menor al 20 % del precio pagado.',
    escenarios: ['dentro_de_plazo'],
    cuandoUsar: 'Apoyo opcional dentro de los dos meses. Se cita el artículo; nunca se calcula un monto.',
  }),
  norma({
    id: 'mx-art79',
    articulo: 'artículo 79',
    resumen: 'Las garantías son exigibles indistintamente al productor, al importador y al distribuidor.',
    escenarios: ['revisar_garantia'],
    cuandoUsar: 'Apoyo cuando se pide hacer efectiva una garantía.',
  }),
  norma({
    id: 'mx-art77',
    articulo: 'artículo 77',
    resumen: 'Cuando un bien se ofrece con garantía, esta no puede ser menor a 90 días contados desde la entrega.',
    escenarios: ['revisar_garantia'],
    cuandoUsar: 'Apoyo, solo si consta que el producto se ofreció con garantía.',
    requiere: 'garantia_ofrecida',
  }),
  norma({
    id: 'mx-art7',
    articulo: 'artículo 7',
    resumen: 'El proveedor debe respetar los precios, garantías, términos y condiciones ofrecidos.',
    escenarios: ['dentro_de_plazo', 'revisar_garantia'],
    cuandoUsar: 'Apoyo, solo si el producto es distinto de lo ofrecido.',
  }),
];
