import { House, List, Users, type LucideIcon } from 'lucide-react';

/** Los tres destinos de la navegación (decisión 3): «Equipo» lleva a «Cómo funciona». */
export const DESTINOS: readonly { href: string; etiqueta: string; Icono: LucideIcon }[] = [
  { href: '/', etiqueta: 'Inicio', Icono: House },
  { href: '/mis-casos', etiqueta: 'Mis casos', Icono: List },
  { href: '/como-funciona', etiqueta: 'Equipo', Icono: Users },
];

export const paginaActual = (ruta: string, href: string) => (ruta === href ? ('page' as const) : undefined);

export type Volver = { href: string; etiqueta: string };

/** Pantallas que no están en la barra pero tampoco cuelgan de otra: llevan el logo y los accesos, no «volver». */
const SIN_VOLVER: readonly string[] = ['/app', '/guia'];

const A_MIS_CASOS: Volver = { href: '/mis-casos', etiqueta: 'Mis casos' };
const A_INICIO: Volver = { href: '/', etiqueta: 'Inicio' };

/**
 * A dónde vuelve una subpantalla en celular. Un caso, una suscripción o unos plazos ya abiertos viven en
 * «Mis casos»; lo demás cuelga del inicio. Los tres destinos de la barra, la app y la guía no llevan «volver».
 */
export function volverDe(ruta: string): Volver | null {
  if (DESTINOS.some(d => d.href === ruta) || SIN_VOLVER.includes(ruta)) return null;
  if (/^\/(caso|plazos|suscripcion)\/[^/]/.test(ruta)) return A_MIS_CASOS;
  return A_INICIO;
}
