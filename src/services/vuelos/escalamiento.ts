// Si la aerolínea no responde: queja ante Profeco (07 §5). La presenta la persona; nosotros dejamos
// el texto y los pasos listos. Todo por plantilla, sin modelo.
import type { Escalamiento, Fecha, Hechos, RespuestaEmpresa, Vuelo } from '@/contracts';
import { PROFECO } from '@/legal';
import { fechaLarga } from '@/lib/fechas';
import { conRespuestaEmpresa } from '@/services/tipos/fraseRespuesta';
import { hechosDePlantilla, peticionVuelo } from './carta';

export const TEXTO_ESCALAMIENTO_VUELO = 'Te dejamos la queja escrita y los pasos; la presentas tú.';

export function escalamientoVuelo(e: { vuelo: Vuelo; hechos: Hechos; nombre: string; hoy: Fecha; respuesta?: RespuestaEmpresa }): Escalamiento {
  const { vuelo, nombre, hoy } = e;
  const s = vuelo.situacion;
  const c = vuelo.compensacion;
  const ruta = vuelo.origen.includes('no indicado') ? '' : ` de ${vuelo.origen} a ${vuelo.destino}`;
  const peticion = s ? peticionVuelo(s, c).replace(/^Por lo anterior, s/, 'S') : 'Solicito que se revise mi caso.';
  const texto = [
    `Mi nombre es ${nombre.trim()}. Presento una queja contra ${vuelo.aerolinea.trim()}.`,
    `El ${fechaLarga(vuelo.fecha)} debía viajar en el vuelo ${vuelo.numero}${ruta}. ${s ? hechosDePlantilla(s, c) : ''}`.trim(),
    conRespuestaEmpresa(`El ${fechaLarga(hoy)} envié un reclamo por escrito a la aerolínea`, e.respuesta, 'La aerolínea'),
    c ? `Con base en el artículo 47 Bis de la Ley de Aviación Civil: ${peticion.charAt(0).toLowerCase()}${peticion.slice(1)}` : peticion,
    PROFECO.marcadorDomicilio,
  ].join('\n\n');
  return {
    organismo: 'PROFECO',
    via: 'telefono_consumidor',
    portalNombre: PROFECO.telefono.portalNombre,
    portalUrl: PROFECO.telefono.portalUrl,
    texto: texto.slice(0, 2500),
    documentos: ['Pase de abordar', 'Comprobante de pago del boleto', 'Carta de reclamo en PDF (reclamo.pdf)', 'Identificación oficial'],
    pasos: [
      PROFECO.telefono.pasos[0]!,
      PROFECO.telefono.pasos[1]!,
      `Di que presentas una queja contra ${vuelo.aerolinea.trim()} por el vuelo ${vuelo.numero}.`.slice(0, 200),
      'Cuenta tu caso con el texto que te dejamos listo y completa tu domicilio.',
      'Ten a la mano tu pase de abordar, el comprobante de pago, la carta en PDF y tu identificación.',
    ],
  };
}
