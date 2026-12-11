// La página de la aerolínea ficticia solo existe con VUELOS encendida (revisión PR #78, #7).
import { notFound } from 'next/navigation';
import { vuelosActivos } from '@/lib/env';

/** En el servidor, en cada petición: con la bandera apagada la ruta responde 404. */
export function exigirPaginaAeroDemo(): void {
  if (!vuelosActivos()) notFound();
}
