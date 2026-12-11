// Normas de la función 1, «Tus plazos» (docs/spec/v2/06-garantia-retracto.md §2).
// Solo datos: el cálculo `calcular_plazos` lo agrega el corte C7 en este mismo archivo.
// Cotejadas con el texto oficial el 11-12-2026 (docs/spec/v2/L0-verificacion.md).
// mx-art77 y mx-art93 ya viven en base.mx.ts; L0 las volvió a cotejar y no cambian.
import {
  FUENTE_OJN_LFPC, VERIFICADO_L0, leyChile, type NormaVerificada,
} from './norma-verificada';

const LFPC = 'Ley Federal de Protección al Consumidor';
const LEY_19496 = 'Ley N.º 19.496';
const DFL3 = 1160403; // texto refundido de la Ley 19.496 (DFL 3, de 2019)

export const NORMAS_PLAZOS: readonly NormaVerificada[] = [
  {
    id: 'mx-art56',
    pais: 'MX',
    ley: LFPC,
    articulo: 'artículo 56',
    cita: `artículo 56 de la ${LFPC}`,
    resumen:
      'En las ventas a domicilio, mediatas o indirectas, el contrato se perfecciona a los cinco días hábiles ' +
      'desde la entrega del bien o la firma del contrato, lo último que suceda. En ese lapso el consumidor puede ' +
      'revocar su consentimiento sin responsabilidad, por aviso o entrega del bien por un medio fehaciente. ' +
      'El proveedor reintegra el precio; el flete y el seguro corren por cuenta del consumidor.',
    cuandoUsar:
      'Revocación de una compra hecha fuera del local del proveedor (a distancia). No aplica a perecederos ' +
      'recibidos y pagados de contado (art. 51) ni a servicios que se prestan a diez días hábiles o menos de la orden.',
    citaTextual:
      'El contrato se perfeccionará a los cinco días hábiles contados a partir de la entrega del bien o de la ' +
      'firma del contrato, lo último que suceda.',
    version: 'Artículo reformado DOF 04-02-2004 y 11-01-2018',
    fuenteUrl: FUENTE_OJN_LFPC,
    verificadoEl: VERIFICADO_L0,
  },
  {
    id: 'cl-art3bis',
    pais: 'CL',
    ley: LEY_19496,
    articulo: 'artículo 3.º bis',
    cita: `artículo 3.º bis de la ${LEY_19496}`,
    resumen:
      'En contratos celebrados por medios electrónicos o a distancia, y en compras presenciales sin acceso directo ' +
      'al bien, el consumidor puede poner término al contrato dentro de 10 días desde que recibe el producto o, en ' +
      'servicios, desde que los contrata y antes de que se presten. Si el proveedor no envió la confirmación escrita ' +
      'del contrato, el plazo se extiende a 90 días. El proveedor devuelve lo pagado antes de 45 días desde la ' +
      'comunicación del retracto; en servicios, solo lo que no corresponda a servicios ya prestados.',
    cuandoUsar:
      'Retracto de una compra a distancia o presencial sin acceso directo al bien. No procede si el bien se deterioró ' +
      'por hecho imputable al consumidor, ni en los bienes y servicios excluidos (ver salvedades).',
    citaTextual:
      'De no ser así, el plazo se extenderá a noventa días.',
    version: 'DFL 3 (2019), última versión desde 11-07-2025 (Ley 21.755); art. 3.º bis reformado por Ley 21.398, D.O. 24-12-2021',
    salvedades: [
      'Servicios: el retracto se ejerce antes de la prestación; la devolución excluye lo ya prestado.',
      'Servicios: el proveedor puede excluir el retracto si lo informó de forma inequívoca, destacada y fácilmente ' +
        'accesible antes de contratar y pagar.',
      'Bienes excluidos: los que por su naturaleza no se pueden devolver, se deterioran o caducan con rapidez, se ' +
        'confeccionaron según especificaciones del consumidor, o son de uso personal.',
      'No procede si el bien se deterioró por hecho imputable al consumidor.',
      'Se restituyen en buen estado los elementos originales del embalaje, o su valor informado.',
    ],
    fuenteUrl: leyChile(DFL3, 10239814),
    verificadoEl: VERIFICADO_L0,
  },
  {
    id: 'cl-art20',
    pais: 'CL',
    ley: LEY_19496,
    articulo: 'artículo 20',
    cita: `artículo 20 de la ${LEY_19496}`,
    resumen:
      'Si el producto tiene deficiencias que lo hacen no apto para su uso, no cumple lo convenido o tiene vicios ' +
      'ocultos, el consumidor puede optar, a su arbitrio, entre la reparación gratuita, el cambio o la devolución ' +
      'de lo pagado, sin perjuicio de la indemnización por los daños.',
    cuandoUsar: 'Norma principal de la garantía legal en Chile.',
    citaTextual:
      'el consumidor tiene el derecho irrenunciable a optar, a su arbitrio, entre la reparación gratuita del bien',
    version: 'DFL 3 (2019), última versión desde 11-07-2025 (Ley 21.755)',
    fuenteUrl: leyChile(DFL3, 10239857),
    verificadoEl: VERIFICADO_L0,
  },
  {
    id: 'cl-art21',
    pais: 'CL',
    ley: LEY_19496,
    articulo: 'artículo 21',
    cita: `artículo 21 de la ${LEY_19496}`,
    resumen:
      'Los derechos del artículo 20 se ejercen ante el vendedor dentro de los seis meses siguientes a la recepción del ' +
      'producto, si no se deterioró por hecho imputable al consumidor. Si se vendió con una garantía mayor, prevalece ' +
      'esa. En perecibles, el plazo es el impreso en el producto o, a falta de él, siete días. Para la devolución del ' +
      'dinero, el plazo se cuenta desde la fecha de la boleta o factura y no se suspende nunca.',
    cuandoUsar: 'Plazo de la garantía legal en Chile; solo junto al artículo 20. Las bases cambian por remedio (ver salvedades).',
    citaTextual:
      'dentro de los seis meses siguientes a la fecha en que se haya recibido el producto',
    version: 'DFL 3 (2019), última versión desde 11-07-2025; plazo de seis meses por Ley 21.398, D.O. 24-12-2021',
    salvedades: [
      'Reparación y cambio: seis meses desde la recepción del producto.',
      'Devolución del dinero: desde la fecha de la boleta o factura, sin suspensión en caso alguno.',
      'Perecibles o de uso en plazos breves: el plazo impreso en el producto o su envoltorio; si no hay, siete días.',
      'El plazo legal y el de la póliza se suspenden mientras se ejerce cualquiera de las garantías (salvo devolución).',
      'El consumidor elige libremente entre la garantía del proveedor y la garantía legal.',
    ],
    fuenteUrl: leyChile(DFL3, 10239858),
    verificadoEl: VERIFICADO_L0,
  },
];
