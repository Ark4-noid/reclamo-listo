// Textos del servicio ficticio «Cine Demo» (docs/spec/suscripciones/01-flujo-y-pantallas.md, sección 6).
// El Detective abre la página de ayuda y el código comprueba que el enlace y cada paso estén
// escritos aquí tal cual: cambiar un texto de este archivo cambia lo que se puede confirmar.

/** Dominio fijo: el mismo que usa el directorio de servicios, también cuando lo lee una vista previa. */
export const BASE_CINE_DEMO = 'https://reclamo-listo-omega.vercel.app/demo/cine-demo';
export const URL_CANCELAR = `${BASE_CINE_DEMO}/cancelar`;
export const URL_PAUSAR = `${BASE_CINE_DEMO}/pausar`;

export const ROTULO_DEMOSTRACION = 'Página de demostración de Reclamo Listo. Cine Demo no existe.';
export const TITULO_AYUDA = 'Cine Demo · Centro de ayuda';

export const PASOS_CANCELAR: readonly string[] = [
  'Entra a tu cuenta y abre «Membresía».',
  'Toca «Cancelar membresía».',
  'Confirma con «Finalizar cancelación».',
];
