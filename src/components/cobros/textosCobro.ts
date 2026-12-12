// Textos de la interfaz de cobros (spec v2 §8 y R14). Funciones puras: se prueban sin navegador.
import type { Cobro, Movimiento } from '@/contracts';
import { fechaSinAnio, monto } from '@/lib/fechas';

export const OPCIONES_RECONOCE = [
  { valor: 'si', titulo: 'Sí, pero me cobró mal', detalle: 'Le compré y me cobró dos veces o de más' },
  { valor: 'no', titulo: 'No hice esa compra', detalle: 'No reconozco este cargo' },
  { valor: 'no_seguro', titulo: 'No estoy seguro', detalle: 'Usamos la vía con el plazo más corto' },
] as const;

export const AVISO_PRIVACIDAD = 'No guardamos tu número de cuenta ni tu saldo. La captura se borra al terminar.';
export const AVISO_DEMO = 'Banco Demo y este estado de cuenta son de demostración.';
export const avisoBuzon = (banco: boolean) =>
  `Modo demostración: la carta va a un buzón de prueba, no ${banco ? 'a tu banco' : 'al comercio'}.`;
/**
 * Ayuda de «Tu correo» antes de aprobar. No promete copia ni recordatorio por correo: en la demostración solo
 * salen hacia correos de la lista de permitidos, y eso se sabe recién al enviar (lo dice la pantalla de enviado).
 */
export const ayudaCorreo = (banco: boolean) =>
  `${banco ? 'Va en tu solicitud, para que tu banco te responda.' : 'A este correo te responde el comercio.'} El recordatorio queda en «Mis casos».`;
/** R14: la suspensión del pago es condicional. Nunca «deja de pagar». */
export const SUSPENSION = 'Mientras tu banco resuelve la aclaración, la ley prevé que no te exija ese pago en los cargos que determine la Condusef. Confírmalo al presentar tu solicitud.';

export const montoFila = (m: Pick<Movimiento, 'monto' | 'moneda'>) => monto(m.monto, m.moneda);

export function filasReclamadas(cobro: Cobro): Movimiento[] {
  return cobro.movimientos.filter(m => cobro.senalados.includes(m.n));
}

/** Movimientos de una anomalía duplicada que incluye una fila reclamada. */
export function parejas(cobro: Cobro): Set<number> {
  const s = new Set<number>();
  for (const a of cobro.anomalias) {
    if (a.tipo === 'duplicado' && a.movimientos.some(n => cobro.senalados.includes(n))) a.movimientos.forEach(n => s.add(n));
  }
  return s;
}

export function esRepetido(cobro: Cobro): boolean {
  return parejas(cobro).size > 0;
}

export function tituloCobro(cobro: Cobro): string {
  if (cobro.via === 'banco') return 'Tu solicitud de aclaración está lista';
  return esRepetido(cobro) ? 'Encontramos el cobro repetido' : 'Tu reclamo por el cobro está listo';
}

/** «Dos cobros de $1,299.00 de Tienda Centro el 2 de diciembre. Reclamamos uno.» */
export function loQueVimos(cobro: Cobro): string {
  const reclamadas = filasReclamadas(cobro);
  const primera = reclamadas[0];
  if (!primera) return '';
  const grupo = cobro.movimientos.filter(m => parejas(cobro).has(m.n));
  if (grupo.length > 1) {
    const cuantos = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco'][grupo.length] ?? String(grupo.length);
    const reclamo = reclamadas.length === 1 ? 'Reclamamos uno.' : `Reclamamos ${reclamadas.length}.`;
    const mismoDia = grupo.every(m => m.fecha === grupo[0]!.fecha);
    return `${cuantos} cobros de ${montoFila(primera)} de ${primera.comercio}${mismoDia ? ` el ${fechaSinAnio(primera.fecha)}` : ''}. ${reclamo}`;
  }
  return reclamadas.length === 1
    ? `Un cobro de ${montoFila(primera)} de ${primera.comercio} el ${fechaSinAnio(primera.fecha)}.`
    : `${reclamadas.length} cobros por un total de ${monto(cobro.montoReclamado, 'MXN')}.`;
}

export function textoVia(cobro: Cobro): { titulo: string; texto: string; cambiar: string; nuevo: 'si' | 'no' } {
  const comercio = filasReclamadas(cobro)[0]?.comercio ?? 'el comercio';
  const total = monto(cobro.montoReclamado, 'MXN');
  if (cobro.via === 'comercio') {
    return {
      titulo: 'Va al comercio',
      texto: esRepetido(cobro)
        ? `Le compraste a ${comercio} y te cobró de más. Le pedimos que devuelva ${total}.`
        : `Le compraste a ${comercio} y el cargo no es el acordado. Le pedimos que devuelva ${total}.`,
      cambiar: 'No hice esa compra', nuevo: 'no',
    };
  }
  return {
    titulo: 'Va a tu banco',
    texto: cobro.viaOrigen === 'por_defecto'
      ? `Como no estás seguro, usamos la vía del banco: es la que tiene el plazo más corto. Pides la aclaración de ${total}.`
      : `No reconoces el cargo de ${comercio}. Pides a tu banco la aclaración de ${total}.`,
    cambiar: 'Sí le compré a este comercio', nuevo: 'si',
  };
}
