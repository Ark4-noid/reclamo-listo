// Texto para Profeco si la empresa no responde (docs/spec/03-agentes.md §9, 04-base-legal.md §2).
// Todo por plantilla, sin modelo: no consume presupuesto y no puede inventar.
import type { ArmarEscalamiento, Hechos, Norma } from '@/contracts';
import { PROFECO, buscarTienda } from '@/legal';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { folioSeguro } from './bloques';
import { conRespuestaEmpresa } from '../fraseRespuesta';
import { PETICION_TEXTO, fallaSegura } from './plantillas';

/** «los artículos 82, 92 y 93 de la Ley Federal de Protección al Consumidor» */
function citaConjunta(normas: readonly Norma[]): string | null {
  const primera = normas[0];
  if (!primera) return null;
  const numeros = normas
    .filter(n => n.ley === primera.ley)
    .map(n => n.articulo.replace(/^art[íi]culo\s+/i, ''))
    .filter((n, i, todos) => todos.indexOf(n) === i);
  if (numeros.length === 1) return `el artículo ${numeros[0]} de la ${primera.ley}`;
  return `los artículos ${numeros.slice(0, -1).join(', ')} y ${numeros[numeros.length - 1]} de la ${primera.ley}`;
}

function parrafoCompra(hechos: Hechos): string {
  const folio = folioSeguro(hechos.folio);
  const partes = [
    `El ${fechaLarga(hechos.fechaCompra)} compré el siguiente producto: ${hechos.producto.trim()}` +
      (hechos.precio === null ? '' : `, por ${montoConMoneda(hechos.precio, hechos.moneda)}`) +
      (folio === null ? '' : ` (ticket con folio ${folio})`) + '.',
  ];
  if (!hechos.fechaRecepcionSupuesta) {
    partes.push(hechos.fechaRecepcion === hechos.fechaCompra ? 'Lo recibí ese mismo día.' : `Lo recibí el ${fechaLarga(hechos.fechaRecepcion)}.`);
  }
  partes.push(fallaSegura(hechos));
  if (hechos.fechaFalla) partes.push(`La falla se presentó el ${fechaLarga(hechos.fechaFalla)}.`);
  return partes.join(' ');
}

export const armarEscalamiento: ArmarEscalamiento = ({ hechos, derecho, normas, nombre, hoy, respuesta }) => {
  if (hechos.pais !== 'MX') throw new Error(`armarEscalamiento: el país ${hechos.pais} no está construido`);

  const citables = derecho.escenario === 'fuera_de_alcance' ? [] : normas;
  const cita = citaConjunta(citables);
  const peticion = PETICION_TEXTO[derecho.peticionRecomendada];
  const solicitud =
    derecho.escenario === 'dentro_de_plazo' ? `solicito ${peticion}.`
      : derecho.escenario === 'revisar_garantia' ? `solicito que se haga efectiva la garantía del producto mediante ${peticion}.`
        : 'solicito que se revise mi caso y se me proponga una solución.';
  const parrafoSolicitud = cita === null
    ? solicitud.charAt(0).toUpperCase() + solicitud.slice(1)
    : `Con base en ${cita}, ${solicitud}`;

  const texto = [
    `Mi nombre es ${nombre.trim()}. Presento una queja contra ${hechos.tienda.trim()}.`,
    parrafoCompra(hechos),
    conRespuestaEmpresa(`El ${fechaLarga(hoy)} envié un reclamo por escrito a la empresa`, respuesta),
    parrafoSolicitud,
    PROFECO.marcadorDomicilio,
  ].join('\n\n');

  // Regla de 04-base-legal.md: con convenio → Concilianet; si no, Teléfono del Consumidor.
  // No se afirma que la empresa «no está»: se dice «no la encontramos en la lista».
  const conConvenio = buscarTienda(hechos.tienda, hechos.pais)?.concilianet === true;
  if (conConvenio) {
    return {
      organismo: PROFECO.organismo,
      via: PROFECO.concilianet.via,
      portalNombre: PROFECO.concilianet.portalNombre,
      portalUrl: PROFECO.concilianet.portalUrl,
      texto,
      documentos: [...PROFECO.documentos],
      pasos: [...PROFECO.concilianet.pasos],
    };
  }
  return {
    organismo: PROFECO.organismo,
    via: PROFECO.telefono.via,
    portalNombre: PROFECO.telefono.portalNombre,
    portalUrl: PROFECO.telefono.portalUrl,
    texto,
    documentos: [...PROFECO.documentos],
    pasos: [
      `No encontramos a ${hechos.tienda.trim()} en la lista de empresas que concilian en línea con Profeco.`.slice(0, 200),
      ...PROFECO.telefono.pasos,
    ],
  };
};
