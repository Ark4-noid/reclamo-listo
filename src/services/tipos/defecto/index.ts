import { ErrorReclamo, parrafosCarta, type Caso } from '@/contracts';
import { normasPorId } from '@/legal';
import { fechaLarga, instanteSeguimiento, montoConMoneda } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';
import type { ModuloTipo } from '../contrato';
import { cuerpoAviso, plazoRespuestaAviso } from './correos';
import { armarEscalamiento } from './escalamiento';
import { cartaDePlantilla } from './plantillas';
import { procesarDefecto } from './procesar';
import { resumenDefecto } from './resumen';
import { validarCartaDeCaso } from './validadores';
import { folioSeguro } from './bloques';

function datosCarta(caso: Caso) {
  const { hechos, derecho } = caso;
  if (!hechos || !derecho) throw new ErrorReclamo('ESTADO_INVALIDO');
  const normas = normasPorId([derecho.normaPrincipal, ...derecho.normasApoyo].filter(id => id !== null));
  return { hechos, derecho, normas };
}

/** El comportamiento del MVP vive aquí; los consumidores comunes no conocen reglas de defecto. */
export const moduloDefecto: ModuloTipo = {
  tipo: 'defecto',
  datosFaltantes: c => c.relatoEscrito || c.tieneAudio || c.relato ? []
    : [{ campo: 'relato', pregunta: '¿Qué pasó con tu compra?' }],
  procesar: procesarDefecto,
  validarCarta: validarCartaDeCaso,
  cartaDePlantilla(caso, entrada) {
    return cartaDePlantilla({ ...datosCarta(caso), ...entrada });
  },
  documento(caso, carta) {
    const h = caso.hechos;
    const folio = folioSeguro(h?.folio ?? null);
    return {
      titulo: 'Reclamo de consumo', tituloDatos: 'DATOS DE LA COMPRA',
      filas: h ? [
        ['Tienda', h.tienda], ['Producto', h.producto],
        ['Fecha de compra', fechaLarga(h.fechaCompra)], ['Fecha de recepción', fechaLarga(h.fechaRecepcion)],
        ...(h.precio !== null ? [['Monto pagado', montoConMoneda(h.precio, h.moneda)] as [string, string]] : []),
        ...(folio ? [[`Folio del ${PAISES[caso.pais ?? h.pais].comprobante}`, folio] as [string, string]] : []),
      ] : [],
      parrafos: parrafosCarta(carta),
    };
  },
  avisos(caso, entrada) {
    const plazo = plazoRespuestaAviso(caso);
    const desde = plazo && !entrada.segundosSeguimiento ? new Date(entrada.enviadoEn) : entrada.ahora;
    return {
      programadoPara: instanteSeguimiento(desde, caso.pais ?? 'MX', entrada.segundosSeguimiento, plazo),
      correo: caso.persona && caso.pais ? cuerpoAviso(caso, entrada.enviadoEn, entrada.urlBase) : null,
    };
  },
  resumen: resumenDefecto,
  escalamiento(caso, hoy) {
    return armarEscalamiento({ ...datosCarta(caso), nombre: caso.persona?.nombre ?? '[Tu nombre]', hoy });
  },
};
