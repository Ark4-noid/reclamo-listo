import { Clasificacion, type ClasificarDocumento, type TipoDocumento } from '@/contracts';
import { documentoDemo } from './imagenesDemo';

export type BanderasClasificacion = {
  suscripciones?: boolean;
  vuelos?: boolean;
  cobros?: boolean;
};

// Nombres de archivo o marcadores de texto en bytes para las pruebas; no hace OCR ni llama a red.
const DOCUMENTOS = [
  { patron: /tienda[ _-]*centro|ticket|boleta/, tipo: 'boleta', resumen: 'Ticket de Tienda Centro por $8,999.00' },
  { patron: /cine[ _-]*demo|suscripci[oó]n/, tipo: 'suscripcion', resumen: 'Suscripción de Cine Demo' },
  { patron: /aero[ _-]*demo|ad[ _-]*214|pase[ _-]*abordar/, tipo: 'pase_abordar', resumen: 'Pase de abordar de Aero Demo, vuelo AD 214' },
  { patron: /banco[ _-]*demo|estado[ _-]*cuenta|cartola/, tipo: 'estado_cuenta', resumen: 'Estado de cuenta de Banco Demo' },
] satisfies { patron: RegExp; tipo: TipoDocumento; resumen: string }[];

export function crearClasificadorFalso(banderas: BanderasClasificacion = {}): ClasificarDocumento {
  return async ({ imagen, nombreArchivo = '', zonaHoraria }) => {
    const marcador = `${nombreArchivo} ${new TextDecoder().decode(imagen.bytes.slice(0, 4096))}`.toLowerCase();
    // Primero por contenido (la interfaz real sube toda foto como «ticket.jpg»); después, por nombre o marcador.
    const porContenido = documentoDemo(imagen.bytes);
    const documento = (porContenido && DOCUMENTOS.find(d => d.tipo === porContenido)) || DOCUMENTOS.find(d => d.patron.test(marcador));
    const activo = documento && (documento.tipo === 'boleta'
      || (documento.tipo === 'suscripcion' && banderas.suscripciones)
      || (documento.tipo === 'pase_abordar' && banderas.vuelos)
      || (documento.tipo === 'estado_cuenta' && banderas.cobros));
    // El estado de cuenta de demo trae Ciudad de México y MXN impresos: México por documento, sin mirar bytes sueltos.
    const paisDocumento = porContenido === 'estado_cuenta' ? 'MX'
      : documento ? (/chile|\bcl\b|\brut\b/.test(marcador) ? 'CL' : 'MX') : null;
    const paisZona = zonaHoraria === 'America/Santiago' || zonaHoraria === 'America/Punta_Arenas' ? 'CL' : null;
    return Clasificacion.parse({
      tipo: activo ? documento.tipo : 'otro',
      confianza: activo ? 0.98 : 0,
      pais: paisDocumento ?? paisZona ?? 'MX',
      paisOrigen: paisDocumento ? 'documento' : paisZona ? 'zona_horaria' : 'supuesto',
      senales: activo ? ['Documento de demostración', paisDocumento === 'CL' ? 'Moneda CLP' : 'Moneda MXN'] : [],
      resumen: activo ? documento.resumen : 'No pudimos reconocer el documento',
    });
  };
}
