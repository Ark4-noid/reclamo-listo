// «Aero Demo»: aerolínea ficticia de la demostración (07 §7). No existe; no usa logos ni colores
// de aerolíneas reales. Su página de ayuda la publica Reclamo Listo, como «Cine Demo».
import type { CanalReclamo } from '@/contracts';

/** Dominio fijo, el mismo que usa «Cine Demo», también cuando lo lee una vista previa. */
export const BASE_AERO_DEMO = 'https://reclamo-listo-omega.vercel.app/demo/aero-demo';
export const URL_AYUDA_AERO_DEMO = `${BASE_AERO_DEMO}/ayuda`;
export const CORREO_AERO_DEMO = 'reclamos@aero-demo.example';
export const ROTULO_AERO_DEMO = 'Página de demostración de Reclamo Listo. Aero Demo es una aerolínea de demostración: no existe.';
export const TITULO_AYUDA_AERO_DEMO = 'Aero Demo · Ayuda al pasajero';
export const PASOS_RECLAMO_AERO_DEMO: readonly string[] = [
  'Escribe a nuestro canal de reclamos con tu número de vuelo y la fecha.',
  'Adjunta tu pase de abordar y el comprobante de pago.',
  'Te respondemos por correo.',
];

export function esAeroDemo(aerolinea: string): boolean {
  return /^aero\s*-?\s*demo$/i.test(aerolinea.trim());
}

export function canalAeroDemo(): CanalReclamo {
  return {
    tipo: 'correo', correo: CORREO_AERO_DEMO, urlFormulario: null,
    nombreCanal: 'Reclamos de pasajeros de Aero Demo',
    fuenteUrl: URL_AYUDA_AERO_DEMO, fuenteTitulo: TITULO_AYUDA_AERO_DEMO,
    verificado: true, origen: 'directorio', descartados: [], notas: null,
  };
}
