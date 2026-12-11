// Textos de «Tus plazos» (docs/spec/v2/06 §7 y R10). Nunca «perdiste» ni «fuera de plazo».
import type { BaseFecha, Certeza, Pais, Plazo, PlazoId } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';

export const TITULO_PLAZO: Readonly<Record<PlazoId, string>> = {
  retracto: 'Arrepentirte de la compra',
  reclamo_directo: 'Reclamar si falla',
  garantia_legal: 'Reclamar si falla',
  garantia_ofrecida: 'Garantía del producto',
};

export const EXPLICACION_PLAZO: Readonly<Record<PlazoId, string>> = {
  retracto: 'Si compraste a distancia, puedes revocar tu compra. El envío de vuelta corre por tu cuenta.',
  reclamo_directo: 'Si sale defectuoso, puedes pedir el cambio, la reparación o la devolución directamente a la tienda. Tu garantía puede cubrirte por más tiempo.',
  garantia_legal: 'Si falla, puedes elegir entre reparación, cambio o devolución de lo pagado.',
  garantia_ofrecida: 'La garantía que te ofrecieron con el producto. Revisa tu póliza: puede durar más.',
};

export const ETIQUETA_CERTEZA: Readonly<Record<Certeza, string>> = {
  confirmada: 'Fecha confirmada',
  estimada: 'Estimación',
  minimo_legal: 'Mínimo legal',
};

const BASE: Readonly<Record<BaseFecha, string>> = {
  entrega: 'desde que lo recibiste',
  firma: 'desde que firmaste el contrato',
  compra: 'desde la fecha de tu compra',
};

/**
 * Certeza del vencimiento, aparte de la de la fecha base (R10): una base confirmada no vuelve cierto
 * un plazo en días hábiles sin feriados, y un mínimo legal no es un vencimiento.
 */
export function certezaVencimiento(p: Plazo): string {
  if (p.certeza === 'minimo_legal') return ETIQUETA_CERTEZA.minimo_legal;
  if (p.certeza === 'estimada' || p.diasHabilesSinFeriados) return 'Fecha estimada';
  return ETIQUETA_CERTEZA.confirmada;
}

/** «Fecha estimada · Contamos desde que lo recibiste (11 de diciembre de 2026)», con la base supuesta si lo es. */
export function textoBase(p: Plazo): string | null {
  if (!p.base || !p.desde) return null;
  const supuesta = p.certeza === 'estimada' ? ', fecha supuesta' : '';
  return `${certezaVencimiento(p)} · Contamos ${BASE[p.base]} (${fechaLarga(p.desde)}${supuesta})`;
}

/** Texto del chip: siempre palabras, el color nunca va solo. */
export function textoChip(p: Plazo): string {
  switch (p.estado) {
    case 'vencido': return 'Ya pasó';
    case 'pudo_terminar': return 'Pudo terminar (estimación)';
    case 'falta_dato': return 'Falta un dato';
    case 'no_aplica': return 'No aplica';
    default: {
      const n = p.diasRestantes ?? 0;
      // Un mínimo legal no vence ese día: dura al menos hasta ahí.
      if (p.certeza === 'minimo_legal') return n === 0 ? 'Al menos hasta hoy' : n === 1 ? 'Al menos 1 día más' : `Al menos ${n} días más`;
      const estimacion = p.certeza === 'estimada' || p.diasHabilesSinFeriados ? ' (estimación)' : '';
      const dias = n === 0 ? 'Vence hoy' : n === 1 ? 'Queda 1 día' : `Quedan ${n} días`;
      return p.estado === 'por_vencer' ? `Vence pronto · ${dias}${estimacion}` : `${dias}${estimacion}`;
    }
  }
}

export const BAJADA_PLAZOS = 'Los calculamos con tu ticket. Te avisamos antes de que venzan.';
export const AYUDA_AVISOS =
  'Te escribimos 2 días antes de que termine el plazo para arrepentirte y 15 días antes de los demás. ' +
  'Los días hábiles son una estimación: no contamos feriados.';
export const NOTA_BUZON_PRUEBA = 'Modo demostración: los avisos llegan a un buzón de prueba.';
export const AVISOS_APAGADOS = 'Los avisos por correo no están activos en este momento. Tus plazos quedan guardados en este enlace.';
export const TEXTO_SOLO_PLAZOS = 'Guardamos solo tus plazos. La foto y el relato ya se borraron.';
export const TEXTO_FOTO_NUEVA = 'Para reclamar necesitamos otra foto de tu ticket: la anterior ya se borró.';

/** Segundo paso tras «Arrepentirme»: en México se revoca la compra (LFPC art. 56); en los demás países, retracto. */
export function rotuloCartaArrepentimiento(pais: Pais): string {
  return pais === 'MX' ? 'Preparar mi carta de revocación' : 'Preparar mi carta de retracto';
}
