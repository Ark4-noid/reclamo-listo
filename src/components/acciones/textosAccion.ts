// Textos de la página de confirmación (docs/spec/v2/05-correos-con-acciones.md §4 y el boceto aprobado).
import type { OpcionAccion } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
import { ETIQUETA } from '@/services/acciones/botones';
import type { VistaDominio } from '@/services/acciones/dominio';

export { ETIQUETA };

export function titulo(vista: VistaDominio): string {
  if (vista.t === 'caso') return `Tu reclamo a ${vista.tienda ?? 'la tienda'}`;
  return `Tu suscripción a ${vista.servicio ?? 'tu servicio'}`;
}

export function pregunta(vista: VistaDominio): string {
  return vista.t === 'caso' ? '¿Te respondieron?' : '¿Qué hacemos con tu suscripción?';
}

/** Una frase por opción: qué pasa si la confirmas. */
export function queVaAPasar(opcion: OpcionAccion, vista: VistaDominio): string {
  switch (opcion) {
    case 'resuelto':
      return 'Marcamos tu reclamo como resuelto.';
    case 'sin_respuesta':
      return vista.t === 'caso' && vista.pais === 'CL'
        ? 'Te mostramos tu reclamo ante el SERNAC, ya escrito.'
        : 'Te mostramos tu queja ante Profeco, ya escrita.';
    case 'cancelar':
      return 'Enviamos tu solicitud al buzón de prueba y te mostramos dónde terminar la cancelación en tu cuenta.';
    case 'mantener': {
      if (vista.t !== 'suscripcion') return 'No hacemos nada.';
      const servicio = vista.servicio ?? 'El servicio';
      const cuanto = vista.montoTexto ? ` ${vista.montoTexto}` : '';
      const cuando = vista.fechaCobro ? ` el ${fechaLarga(vista.fechaCobro)}` : '';
      return `No hacemos nada. ${servicio} te cobra${cuanto}${cuando}.`;
    }
  }
}

/** «Ya nos dijiste que…» (EV-54: «Ya nos dijiste que cancelas»). */
export function yaDecidido(opcion: OpcionAccion): string {
  const que: Record<OpcionAccion, string> = {
    resuelto: 'se resolvió',
    sin_respuesta: 'no te han respondido',
    cancelar: 'cancelas',
    mantener: 'la mantienes',
  };
  return `Ya nos dijiste que ${que[opcion]}.`;
}

export function abrir(t: VistaDominio['t']): string {
  return t === 'caso' ? 'Abrir mi caso' : 'Abrir mi suscripción';
}

export function sinCambios(t: VistaDominio['t']): string {
  return t === 'caso'
    ? 'Abrir el enlace no cambió nada. Solo cuenta cuando confirmas.'
    : 'Abrir el enlace no canceló nada. Solo cuenta cuando confirmas.';
}

export const NO_PUDIMOS = 'No pudimos completar el paso. Inténtalo de nuevo.';
/** Sin JavaScript no se puede confirmar aquí: la salida es el caso, que funciona igual. */
export const SIN_JAVASCRIPT = 'Para confirmar aquí necesitas activar JavaScript. También puedes responder desde tu caso.';
export const EN_CURSO = 'Estamos terminando este paso. Espera un momento.';
