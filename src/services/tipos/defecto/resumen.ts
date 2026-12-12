// Resumen público de un caso, para el panel de Deska (docs/spec/06-api-y-contratos.md, ResumenCaso).
// Se arma campo por campo, nunca copiando el caso: no lleva nombre, correo, relato, carta ni destinatarios.
import type { Caso, EstadoCaso, ResumenCaso } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { textoEscalado } from '../fraseRespuesta';

const TEXTO: Record<Exclude<EstadoCaso, 'enviado' | 'escalado'>, string> = {
  recibido: 'Recibido. Falta prepararlo',
  procesando: 'Preparando tu reclamo',
  listo_para_aprobar: 'Carta lista. Falta tu aprobación',
  toca_seguimiento: 'Toca revisar: ¿te respondieron?',
  resuelto: 'Resuelto',
  error: 'No pudimos prepararlo. Vuelve a intentarlo',
  plazos_guardados: 'Plazos guardados',
};

export function resumenDefecto(caso: Caso, urlBase: string): ResumenCaso {
  const seguimientoEl = caso.seguimiento?.programadoPara ?? null;
  const estadoTexto = caso.estado === 'enviado'
    ? (seguimientoEl ? `Enviado. Te recordamos revisar el ${fechaSinAnio(hoyEn(caso.pais ?? 'MX', new Date(seguimientoEl)))}` : 'Enviado')
    : caso.estado === 'escalado' ? textoEscalado(caso) : TEXTO[caso.estado];
  return {
    id: caso.id,
    estado: caso.estado,
    estadoTexto,
    pais: caso.pais,
    tienda: caso.hechos?.tienda ?? null,
    producto: caso.hechos?.producto ?? null,
    creadoEn: caso.creadoEn,
    enviadoEn: caso.envio?.enviadoEn ?? null,
    seguimientoEl,
    url: `${urlBase.replace(/\/+$/, '')}/caso/${caso.id}`,
  };
}
