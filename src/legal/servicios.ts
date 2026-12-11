// Directorio de servicios de suscripción conocidos (módulo «Cancela a tiempo»).
// Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 4. No toca `directorio.ts`.
// El Detective de suscripciones solo abre los dominios de esta lista. Fuera de ella: `no_encontrado`, sin búsqueda.
import type { Fecha } from '@/contracts';

export type ServicioConocido = {
  nombres: string[];                 // variantes para reconocerlo en la captura
  dominios: string[];                // dominios que se pueden abrir
  paginaAyuda: string;
  respaldo: { urlCancelacion: string; fuenteUrl: string; verificadoEl: Fecha } | null;
  demostracion: boolean;
};

/**
 * Dominio fijo de las páginas de Cine Demo. Es una constante, no la dirección del despliegue:
 * una vista previa también lee la página de producción.
 */
export const DOMINIO_CINE_DEMO = 'reclamo-listo-omega.vercel.app';
const BASE_CINE_DEMO = `https://${DOMINIO_CINE_DEMO}/demo/cine-demo`;

// Cine Demo es un servicio ficticio: sus tres páginas son nuestras (docs/spec/suscripciones/01-flujo-y-pantallas.md, sección 6).
// El respaldo no se «verificó» en un sitio ajeno: es la dirección que esa misma spec fija para la página de cancelación.
export const SERVICIOS: readonly ServicioConocido[] = [
  {
    nombres: ['cine demo'],
    dominios: [DOMINIO_CINE_DEMO],
    paginaAyuda: `${BASE_CINE_DEMO}/ayuda`,
    respaldo: { urlCancelacion: `${BASE_CINE_DEMO}/cancelar`, fuenteUrl: `${BASE_CINE_DEMO}/ayuda`, verificadoEl: '2026-12-11' },
    demostracion: true,
  },
];

/** Pasos que se muestran cuando no hay pasos confirmados en una página del servicio. */
export const PASOS_GENERALES: readonly string[] = [
  'Entra a tu cuenta.',
  'Abre “Membresía” o “Suscripción”.',
  'Elige “Cancelar” y confirma.',
  'Guarda el correo de confirmación.',
];

/** Minúsculas, sin tildes y con cualquier signo convertido en espacio: 'Cine-Demo' → 'cine demo'. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Reconoce el servicio de una captura. La variante debe aparecer como palabras completas: 'Cine Demo Plus' sí; 'Cine Demostración' no. */
export function buscarServicio(nombre: string): ServicioConocido | null {
  const buscado = ` ${normalizar(nombre)} `;
  if (buscado.trim().length === 0) return null;
  return SERVICIOS.find(s => s.nombres.some(n => buscado.includes(` ${n} `))) ?? null;
}
