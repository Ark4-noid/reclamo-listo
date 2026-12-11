import type { Caso, ResumenCaso } from '@/contracts';
import { obtenerModuloTipo } from './tipos';

export function resumenDeCaso(caso: Caso, urlBase: string): ResumenCaso {
  return obtenerModuloTipo(caso.tipo).resumen(caso, urlBase);
}
