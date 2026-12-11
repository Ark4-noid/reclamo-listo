// Normas de la función 2, vuelo retrasado o cancelado en México (docs/spec/v2/07-vuelos-mx.md §2).
// Solo datos: el cálculo `calcular_compensacion_vuelo` lo agrega el corte C8 en este mismo archivo.
// Ley de Aviación Civil, artículo 47 Bis, cotejado el 11-12-2026 (docs/spec/v2/L0-verificacion.md).
// Texto del artículo según su última reforma, DOF 03-05-2023. El decreto DOF 14-11-2025 reformó
// solo el artículo 4 de esta ley (homologación al Código Nacional de Procedimientos Civiles y Familiares).
import { FUENTE_OJN_LAC, VERIFICADO_L0, type NormaVerificada } from './norma-verificada';

const LAC = 'Ley de Aviación Civil';
const VERSION_47BIS = 'Art. 47 Bis adicionado DOF 26-06-2017, reformado DOF 03-05-2023';

function lac(datos: Pick<NormaVerificada, 'id' | 'articulo' | 'resumen' | 'cuandoUsar' | 'citaTextual'>): NormaVerificada {
  return {
    pais: 'MX',
    ley: LAC,
    cita: `${datos.articulo} de la ${LAC}`,
    version: VERSION_47BIS,
    fuenteUrl: FUENTE_OJN_LAC,
    verificadoEl: VERIFICADO_L0,
    ...datos,
  };
}

export const NORMAS_VUELOS_MX: readonly NormaVerificada[] = [
  lac({
    id: 'mx-lac47bis-v-a',
    articulo: 'artículo 47 Bis, fracción V, inciso a)',
    resumen:
      'Si el retraso es atribuible a la aerolínea y la demora es superior a una hora e inferior a cuatro, se compensa ' +
      'conforme a sus políticas, que deben incluir como mínimo descuentos para vuelos posteriores al mismo destino, ' +
      'alimentos y bebidas, o una combinación. Si la demora es mayor a dos horas pero menor a cuatro, los descuentos ' +
      'no pueden ser menores al 7.5 % del precio del boleto.',
    cuandoUsar: 'Retraso atribuible a la aerolínea de más de una hora y menos de cuatro.',
    citaTextual:
      'Si la demora es mayor a dos horas pero menor a cuatro, los descuentos incluidos en las políticas de ' +
      'compensación no podrán ser menores al 7.5% del precio del boleto.',
  }),
  lac({
    id: 'mx-lac47bis-v-b',
    articulo: 'artículo 47 Bis, fracción V, inciso b)',
    resumen:
      'Si la demora es mayor a cuatro horas, además de la compensación, el pasajero accede a las opciones y, en su ' +
      'caso, a la indemnización que la ley fija para la cancelación atribuible a la aerolínea. En todos los casos ' +
      'debe darse acceso a llamadas y correos a quienes esperan.',
    cuandoUsar: 'Retraso atribuible a la aerolínea de más de cuatro horas; siempre junto a la fracción VI.',
    citaTextual:
      'Si la demora es mayor a cuatro horas, la persona pasajera será compensada conforme a este artículo; además, ' +
      'accederá a las opciones',
  }),
  lac({
    id: 'mx-lac47bis-vi',
    articulo: 'artículo 47 Bis, fracción VI',
    resumen:
      'Si el vuelo se cancela por causa atribuible a la aerolínea, a elección del pasajero: a) reintegro del precio ' +
      'del boleto o de la parte no realizada; b) transporte sustituto en el primer vuelo disponible, con llamadas, ' +
      'correos, alimentos y, si hace falta, hotel y traslados; o c) transporte en una fecha posterior que le convenga. ' +
      'En a) y c), además, una indemnización no inferior al 25 % del precio del boleto o de la parte no realizada.',
    cuandoUsar: 'Cancelación atribuible a la aerolínea, o retraso de más de cuatro horas (fracción V, inciso b).',
    citaTextual:
      'una indemnización a la persona pasajera afectada no inferior al veinticinco por ciento del precio del boleto ' +
      'o de la parte no realizada del viaje',
  }),
  lac({
    id: 'mx-lac47bis-pago',
    articulo: 'artículo 47 Bis, fracción X, segundo párrafo',
    resumen:
      'Las indemnizaciones se pagan dentro de un máximo de diez días naturales posteriores a la reclamación del ' +
      'pasajero; las compensaciones de alimentos y hospedaje se cubren en el momento del retraso.',
    cuandoUsar: 'Plazo de pago de la indemnización; junto a la fracción V o VI.',
    citaTextual:
      'dentro de un periodo máximo de diez días naturales posteriores a su reclamación',
  }),
];
